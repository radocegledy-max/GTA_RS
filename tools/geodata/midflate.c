/*
 * midflate: work with a slice cut out of the middle of a raw deflate stream.
 *
 *   midflate inflate <slice> <out>
 *       Finds the first deflate block boundary in the slice and inflates from there. Bytes that
 *       depend on data before the slice are unknown; they are detected by inflating twice with
 *       two different preset windows and comparing. Prints JSON: where decoding started, how
 *       many bytes came out, and from which output index everything is exact ("clean_from").
 *
 *   midflate lzwscan <file> <from> <expect_len> <tiles_out>
 *       Scans <file> from byte <from> for TIFF-LZW streams that decode to exactly <expect_len>
 *       bytes, writes the decoded tiles back to back to <tiles_out> and prints "pos len" lines.
 *
 * Used to pull a small window out of a very large TIFF that is stored deflated inside a ZIP,
 * without downloading the whole archive.
 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <zlib.h>

static unsigned char *slurp(const char *path, size_t *n) {
  FILE *f = fopen(path, "rb");
  if (!f) { perror(path); exit(2); }
  fseek(f, 0, SEEK_END);
  long sz = ftell(f);
  fseek(f, 0, SEEK_SET);
  unsigned char *buf = malloc(sz + 8);
  if (fread(buf, 1, sz, f) != (size_t)sz) { perror("read"); exit(2); }
  fclose(f);
  *n = sz;
  return buf;
}

static int begin(z_stream *s, const unsigned char *in, size_t n, size_t i, int bit, const unsigned char *dict) {
  if (inflateReset2(s, -15) != Z_OK) return -1;
  if (inflateSetDictionary(s, dict, 32768) != Z_OK) return -1;
  if (bit) {
    if (inflatePrime(s, 8 - bit, in[i] >> bit) != Z_OK) return -1;
    s->next_in = (unsigned char *)in + i + 1;
    s->avail_in = (uInt)0;
    return (int)1; /* caller sets avail_in */
  }
  s->next_in = (unsigned char *)in + i;
  return 0;
}

/* Does a deflate block start at (byte i, bit)? Decode a good stretch without error to be sure. */
static int plausible(z_stream *s, const unsigned char *in, size_t n, size_t i, int bit, const unsigned char *dict, unsigned char *scratch) {
  int skip = begin(s, in, n, i, bit, dict);
  if (skip < 0) return 0;
  size_t start = i + skip, avail = n - start;
  size_t limit = avail < (1u << 20) ? avail : (1u << 20);
  s->avail_in = (uInt)limit;
  size_t out = 0;
  for (;;) {
    s->next_out = scratch;
    s->avail_out = 1 << 16;
    int r = inflate(s, Z_NO_FLUSH);
    out += (1 << 16) - s->avail_out;
    if (r == Z_STREAM_END) return avail == limit && s->avail_in < 16; /* true end of the stream */
    if (r != Z_OK && r != Z_BUF_ERROR) return 0;
    size_t used = limit - s->avail_in;
    if (used >= (1u << 17) && out >= (1u << 17)) return 1;
    if (s->avail_in == 0) return used >= (1u << 15) && out >= (1u << 15);
  }
}

static int cmd_inflate(const char *inpath, const char *outpath) {
  size_t n;
  unsigned char *in = slurp(inpath, &n);
  unsigned char *dictA = malloc(32768), *dictB = malloc(32768), *scratch = malloc(1 << 16);
  memset(dictA, 0x00, 32768);
  memset(dictB, 0xff, 32768);
  z_stream s;
  memset(&s, 0, sizeof s);
  if (inflateInit2(&s, -15) != Z_OK) return 2;

  size_t si = 0;
  int sb = -1;
  size_t search = n < (4u << 20) ? n : (4u << 20);
  for (size_t i = 0; i < search && sb < 0; i++)
    for (int b = 0; b < 8; b++)
      if (plausible(&s, in, n, i, b, dictA, scratch)) { si = i; sb = b; break; }
  if (sb < 0) { printf("{\"found\":0}\n"); return 1; }

  /* Pass A: write the output. */
  FILE *out = fopen(outpath, "wb");
  if (!out) { perror(outpath); return 2; }
  int skip = begin(&s, in, n, si, sb, dictA);
  s.avail_in = (uInt)(n - si - skip);
  unsigned long long total = 0;
  int ended = 0, err = 0;
  for (;;) {
    s.next_out = scratch;
    s.avail_out = 1 << 16;
    int r = inflate(&s, Z_NO_FLUSH);
    size_t got = (1 << 16) - s.avail_out;
    fwrite(scratch, 1, got, out);
    total += got;
    if (r == Z_STREAM_END) { ended = 1; break; }
    if (r != Z_OK && r != Z_BUF_ERROR) { err = r; break; }
    if (s.avail_in == 0 && got == 0) break;
  }
  size_t left = s.avail_in;
  fclose(out);

  /* Pass B: same decode with a different window; any byte that differs is not trustworthy. */
  FILE *ref = fopen(outpath, "rb");
  unsigned char *cmp = malloc(1 << 16);
  skip = begin(&s, in, n, si, sb, dictB);
  s.avail_in = (uInt)(n - si - skip);
  unsigned long long pos = 0, clean_from = 0;
  for (;;) {
    s.next_out = scratch;
    s.avail_out = 1 << 16;
    int r = inflate(&s, Z_NO_FLUSH);
    size_t got = (1 << 16) - s.avail_out;
    if (fread(cmp, 1, got, ref) != got) break;
    for (size_t k = got; k-- > 0;)
      if (cmp[k] != scratch[k]) { clean_from = pos + k + 1; break; }
    pos += got;
    if (r != Z_OK && r != Z_BUF_ERROR) break;
    if (s.avail_in == 0 && got == 0) break;
  }
  fclose(ref);
  printf("{\"found\":1,\"start_byte\":%zu,\"start_bit\":%d,\"out_len\":%llu,\"clean_from\":%llu,\"ended\":%d,\"error\":%d,\"in_left\":%zu}\n",
         si, sb, total, clean_from, ended, err, left);
  return 0;
}

/* TIFF LZW (MSB first, early change). Returns compressed length consumed, or 0 if not a valid stream. */
static size_t lzw(const unsigned char *in, size_t n, unsigned char *out, size_t expect) {
  static unsigned short prefix[4096];
  static unsigned char suffix[4096], first[4096];
  static unsigned short length[4096];
  size_t bitpos = 0, total = n * 8, o = 0;
  int nbits = 9, free_ent = 258, old = -1;
#define GET(code) do { if (bitpos + nbits > total) return 0; \
    size_t by = bitpos >> 3; unsigned v = ((unsigned)in[by] << 16) | ((by + 1 < n ? in[by + 1] : 0) << 8) | (by + 2 < n ? in[by + 2] : 0); \
    code = (v >> (24 - (bitpos & 7) - nbits)) & ((1u << nbits) - 1); bitpos += nbits; } while (0)
  unsigned code;
  GET(code);
  if (code != 256) return 0;
  bitpos = 0;
  for (;;) {
    GET(code);
    if (code == 257) break;
    if (code == 256) {
      nbits = 9; free_ent = 258;
      GET(code);
      if (code == 257) break;
      if (code > 255) return 0;
      if (o >= expect) return 0;
      out[o++] = (unsigned char)code;
      old = (int)code;
      continue;
    }
    if (old < 0) return 0;
    unsigned char fc;
    unsigned len;
    if ((int)code < free_ent) {
      len = code < 256 ? 1 : length[code];
      fc = code < 256 ? (unsigned char)code : first[code];
    } else if ((int)code == free_ent) {
      len = (old < 256 ? 1 : length[old]) + 1;
      fc = old < 256 ? (unsigned char)old : first[old];
    } else return 0;
    if (free_ent < 4096) {
      prefix[free_ent] = (unsigned short)old;
      suffix[free_ent] = fc;
      first[free_ent] = old < 256 ? (unsigned char)old : first[old];
      length[free_ent] = (unsigned short)((old < 256 ? 1 : length[old]) + 1);
    } else return 0;
    if (o + len > expect) return 0;
    unsigned c = code;
    size_t w = o + len;
    while (c >= 256) { out[--w] = suffix[c]; c = prefix[c]; }
    out[--w] = (unsigned char)c;
    if (w != o) return 0;
    o += len;
    old = (int)code;
    free_ent++;
    if (free_ent > (1 << nbits) - 2 && nbits < 12) nbits++;
  }
  if (o != expect) return 0;
  return (bitpos + 7) >> 3;
}

static int cmd_lzwscan(const char *path, size_t from, size_t expect, const char *tilespath) {
  size_t n;
  unsigned char *d = slurp(path, &n);
  unsigned char *tile = malloc(expect);
  FILE *out = fopen(tilespath, "wb");
  if (!out) { perror(tilespath); return 2; }
  size_t p = from;
  while (p + 4 < n) {
    if (d[p] == 0x80 && !(d[p + 1] & 0x80)) {
      size_t used = lzw(d + p, n - p, tile, expect);
      if (used) {
        fwrite(tile, 1, expect, out);
        printf("%zu %zu\n", p, used);
        p += used;
        continue;
      }
    }
    p++;
  }
  fclose(out);
  return 0;
}

int main(int argc, char **argv) {
  if (argc == 4 && !strcmp(argv[1], "inflate")) return cmd_inflate(argv[2], argv[3]);
  if (argc == 6 && !strcmp(argv[1], "lzwscan")) return cmd_lzwscan(argv[2], strtoull(argv[3], 0, 10), strtoull(argv[4], 0, 10), argv[5]);
  fprintf(stderr, "usage: midflate inflate <slice> <out> | midflate lzwscan <file> <from> <expect_len> <tiles_out>\n");
  return 2;
}
