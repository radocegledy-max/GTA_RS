import numpy as np
W='/tmp/claude-0/s/895844480482/scratchpad/work';OFF=252.217
_H=np.load(W+'/dsm.npy',mmap_mode='r')
class Hoff:
    shape=_H.shape
    def __getitem__(self,s):return np.asarray(_H[s],float)-OFF
