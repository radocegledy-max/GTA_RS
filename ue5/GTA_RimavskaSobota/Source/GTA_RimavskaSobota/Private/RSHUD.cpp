#include "RSHUD.h"

#include "CanvasItem.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Engine/EngineTypes.h"
#include "Engine/Texture2D.h"
#include "GameFramework/Pawn.h"
#include "RenderUtils.h"
#include "RSPlayerController.h"
#include "RSVehiclePawn.h"
#include "TextureResource.h"

ARSHUD::ARSHUD()
{
}

void ARSHUD::BeginPlay()
{
	Super::BeginPlay();

	// Auto-load the 2K Humenné-style OSM minimap imported by 00_RUN_ALL_SETUP.py / 01_import_rimavska_sobota.py
	MinimapTexture = LoadObject<UTexture2D>(nullptr, TEXT("/Game/City/Textures/RS_Minimap_OSM_2048.RS_Minimap_OSM_2048"));
}

void ARSHUD::DrawHUD()
{
	Super::DrawHUD();

	if (!Canvas)
	{
		return;
	}

	const ARSPlayerController* PC = Cast<ARSPlayerController>(GetOwningPlayerController());
	const APawn* ActivePawn = PC ? PC->GetPawn() : nullptr;
	const FVector PlayerLoc = ActivePawn ? ActivePawn->GetActorLocation() : FVector(-32500.0f, -13500.0f, 0.0f);
	const float PlayerYaw = ActivePawn ? ActivePawn->GetActorRotation().Yaw : 0.0f;

	if (PC && PC->IsFullMapOpen())
	{
		DrawFullCityMap(PlayerLoc, PlayerYaw);
	}
	else
	{
		DrawCircularMinimap(PlayerLoc, PlayerYaw);
	}

	const ARSVehiclePawn* Car = PC ? PC->GetCurrentVehicle() : nullptr;
	DrawAnalogSpeedometer(Car);
	DrawPromptsAndStatus(PC);
}

void ARSHUD::DrawFilledCircle(const FVector2D& Center, float Radius, const FLinearColor& Color, int32 Segments)
{
	TArray<FCanvasUVTri> Tris;
	Tris.Reserve(Segments);
	const float Step = (2.0f * PI) / static_cast<float>(Segments);

	for (int32 i = 0; i < Segments; ++i)
	{
		const float A0 = i * Step;
		const float A1 = (i + 1) * Step;
		FCanvasUVTri Tri;
		Tri.V0_Pos = Center;
		Tri.V1_Pos = Center + FVector2D(FMath::Cos(A0) * Radius, FMath::Sin(A0) * Radius);
		Tri.V2_Pos = Center + FVector2D(FMath::Cos(A1) * Radius, FMath::Sin(A1) * Radius);
		Tri.V0_UV = FVector2D(0.5f, 0.5f);
		Tri.V1_UV = FVector2D(0.5f, 0.5f);
		Tri.V2_UV = FVector2D(0.5f, 0.5f);
		Tri.V0_Color = Color;
		Tri.V1_Color = Color;
		Tri.V2_Color = Color;
		Tris.Add(Tri);
	}

	FCanvasTriangleItem Item(Tris, GWhiteTexture);
	Item.BlendMode = SE_BLEND_Translucent;
	Canvas->DrawItem(Item);
}

void ARSHUD::DrawCircleOutline(const FVector2D& Center, float Radius, float Thickness, const FLinearColor& Color, int32 Segments)
{
	const float Step = (2.0f * PI) / static_cast<float>(Segments);
	for (int32 i = 0; i < Segments; ++i)
	{
		const float A0 = i * Step;
		const float A1 = (i + 1) * Step;
		const FVector2D P0 = Center + FVector2D(FMath::Cos(A0) * Radius, FMath::Sin(A0) * Radius);
		const FVector2D P1 = Center + FVector2D(FMath::Cos(A1) * Radius, FMath::Sin(A1) * Radius);
		FCanvasLineItem Line(P0, P1);
		Line.SetColor(Color);
		Line.LineThickness = Thickness;
		Canvas->DrawItem(Line);
	}
}

void ARSHUD::DrawCenteredText(const FString& Text, const FVector2D& CenterPos, UFont* Font, const FLinearColor& Color, float Scale)
{
	if (!Font)
	{
		return;
	}
	float W = 0.0f, H = 0.0f;
	GetTextSize(Text, W, H, Font, Scale);
	FCanvasTextItem Item(FVector2D(CenterPos.X - W * 0.5f, CenterPos.Y - H * 0.5f), FText::FromString(Text), Font, Color);
	Item.Scale = FVector2D(Scale, Scale);
	Item.EnableShadow(FLinearColor(0.0f, 0.0f, 0.0f, 0.85f), FVector2D(1.5f, 1.5f));
	Canvas->DrawItem(Item);
}

void ARSHUD::DrawCircularMinimap(const FVector& PlayerLoc, float PlayerYawDeg)
{
	const float Radius = 112.0f;
	const FVector2D Center(142.0f, Canvas->SizeY - 154.0f);

	// Outer drop shadow & metallic bezel
	DrawFilledCircle(Center, Radius + 8.0f, FLinearColor(0.04f, 0.05f, 0.07f, 0.86f), 48);

	// Textured circular OSM radar centered on player position
	const float CenterU = FMath::Clamp((PlayerLoc.X + MapHalfSpanCm) / MapFullSpanCm, 0.05f, 0.95f);
	const float CenterV = FMath::Clamp((PlayerLoc.Y + MapHalfSpanCm) / MapFullSpanCm, 0.05f, 0.95f);
	const float UVRadius = 0.13f; // ~520m radius visible on radar

	if (MinimapTexture && MinimapTexture->GetResource())
	{
		constexpr int32 Segs = 48;
		TArray<FCanvasUVTri> Tris;
		Tris.Reserve(Segs);
		const float Step = (2.0f * PI) / static_cast<float>(Segs);
		const FLinearColor Tint(1.0f, 1.0f, 1.0f, 0.96f);

		for (int32 i = 0; i < Segs; ++i)
		{
			const float A0 = i * Step;
			const float A1 = (i + 1) * Step;
			const float C0 = FMath::Cos(A0), S0 = FMath::Sin(A0);
			const float C1 = FMath::Cos(A1), S1 = FMath::Sin(A1);

			FCanvasUVTri Tri;
			Tri.V0_Pos = Center;
			Tri.V1_Pos = Center + FVector2D(C0 * Radius, S0 * Radius);
			Tri.V2_Pos = Center + FVector2D(C1 * Radius, S1 * Radius);

			Tri.V0_UV = FVector2D(CenterU, CenterV);
			Tri.V1_UV = FVector2D(CenterU + C0 * UVRadius, CenterV + S0 * UVRadius);
			Tri.V2_UV = FVector2D(CenterU + C1 * UVRadius, CenterV + S1 * UVRadius);

			Tri.V0_Color = Tint;
			Tri.V1_Color = Tint;
			Tri.V2_Color = Tint;
			Tris.Add(Tri);
		}

		FCanvasTriangleItem MapItem(Tris, MinimapTexture->GetResource());
		MapItem.BlendMode = SE_BLEND_Translucent;
		Canvas->DrawItem(MapItem);
	}
	else
	{
		DrawFilledCircle(Center, Radius, FLinearColor(0.09f, 0.11f, 0.14f, 0.92f), 48);
	}

	// Crisp outer silver ring & subtle inner radar ring
	DrawCircleOutline(Center, Radius, 3.0f, FLinearColor(0.86f, 0.89f, 0.94f, 0.88f), 48);
	DrawCircleOutline(Center, Radius * 0.55f, 1.0f, FLinearColor(1.0f, 1.0f, 1.0f, 0.15f), 36);

	// North badge at top of radar
	const FVector2D NorthPos(Center.X, Center.Y - Radius - 2.0f);
	DrawFilledCircle(NorthPos, 11.0f, FLinearColor(0.10f, 0.12f, 0.16f, 0.95f), 20);
	DrawCenteredText(TEXT("N"), NorthPos, GEngine->GetSmallFont(), FLinearColor(0.95f, 0.30f, 0.24f, 1.0f), 1.05f);

	// Directional player arrow in center
	const float Rad = FMath::DegreesToRadians(PlayerYawDeg);
	const FVector2D Fwd(FMath::Cos(Rad), FMath::Sin(Rad));
	const FVector2D Side(-Fwd.Y, Fwd.X);
	FCanvasUVTri Arrow;
	Arrow.V0_Pos = Center + Fwd * 13.0f;
	Arrow.V1_Pos = Center - Fwd * 9.0f + Side * 8.0f;
	Arrow.V2_Pos = Center - Fwd * 9.0f - Side * 8.0f;
	Arrow.V0_Color = FLinearColor(0.15f, 0.78f, 1.0f, 1.0f);
	Arrow.V1_Color = FLinearColor(0.05f, 0.52f, 0.92f, 1.0f);
	Arrow.V2_Color = FLinearColor(0.05f, 0.52f, 0.92f, 1.0f);
	TArray<FCanvasUVTri> ArrowTris = { Arrow };
	FCanvasTriangleItem ArrowItem(ArrowTris, GWhiteTexture);
	Canvas->DrawItem(ArrowItem);

	// District / location label below radar
	const FString District = ResolveDistrictName(PlayerLoc);
	DrawCenteredText(District, FVector2D(Center.X, Center.Y + Radius + 22.0f), GEngine->GetMediumFont(), FLinearColor(0.96f, 0.97f, 0.99f, 0.95f), 0.95f);
}

void ARSHUD::DrawFullCityMap(const FVector& PlayerLoc, float PlayerYawDeg)
{
	const float MapSize = FMath::Min(Canvas->SizeX, Canvas->SizeY) * 0.78f;
	const FVector2D TopLeft((Canvas->SizeX - MapSize) * 0.5f, (Canvas->SizeY - MapSize) * 0.5f);

	// Dim background
	DrawRect(FLinearColor(0.02f, 0.03f, 0.05f, 0.78f), 0.0f, 0.0f, Canvas->SizeX, Canvas->SizeY);
	DrawRect(FLinearColor(0.85f, 0.88f, 0.92f, 0.85f), TopLeft.X - 3.0f, TopLeft.Y - 3.0f, MapSize + 6.0f, MapSize + 6.0f);

	if (MinimapTexture && MinimapTexture->GetResource())
	{
		FCanvasTileItem Tile(TopLeft, MinimapTexture->GetResource(), FVector2D(MapSize, MapSize), FLinearColor::White);
		Tile.BlendMode = SE_BLEND_Opaque;
		Canvas->DrawItem(Tile);
	}

	const float U = FMath::Clamp((PlayerLoc.X + MapHalfSpanCm) / MapFullSpanCm, 0.0f, 1.0f);
	const float V = FMath::Clamp((PlayerLoc.Y + MapHalfSpanCm) / MapFullSpanCm, 0.0f, 1.0f);
	const FVector2D Marker(TopLeft.X + U * MapSize, TopLeft.Y + V * MapSize);
	DrawFilledCircle(Marker, 9.0f, FLinearColor(0.15f, 0.82f, 1.0f, 1.0f), 20);
	DrawCircleOutline(Marker, 13.0f, 2.0f, FLinearColor::White, 20);

	DrawCenteredText(
		FString::Printf(TEXT("RIMAVSKÁ SOBOTA — %s  ([M] Zavrieť mapu)"), *ResolveDistrictName(PlayerLoc)),
		FVector2D(Canvas->SizeX * 0.5f, TopLeft.Y - 22.0f),
		GEngine->GetLargeFont(),
		FLinearColor::White,
		1.0f
	);
}

void ARSHUD::DrawAnalogSpeedometer(const ARSVehiclePawn* Vehicle)
{
	const float Radius = 112.0f;
	const FVector2D Center(Canvas->SizeX - 148.0f, Canvas->SizeY - 154.0f);

	const float SpeedKmh = Vehicle ? FMath::Clamp(Vehicle->GetSpeedKmh(), 0.0f, 240.0f) : 0.0f;
	const float RPM = Vehicle ? Vehicle->GetRPM() : 0.0f;
	const float MaxRPM = Vehicle ? Vehicle->GetMaxRPM() : 6000.0f;
	const int32 Gear = Vehicle ? Vehicle->GetCurrentGear() : 0;

	// Dial background & brushed bezel
	DrawFilledCircle(Center, Radius + 6.0f, FLinearColor(0.05f, 0.06f, 0.08f, 0.88f), 48);
	DrawFilledCircle(Center, Radius, FLinearColor(0.08f, 0.09f, 0.12f, 0.92f), 48);
	DrawCircleOutline(Center, Radius, 3.0f, FLinearColor(0.78f, 0.82f, 0.88f, 0.85f), 48);

	// 0..240 km/h ticks across 270 deg sweep (135 deg bottom-left -> 405 deg bottom-right)
	const float StartDeg = 135.0f;
	const float SweepDeg = 270.0f;
	for (int32 Kmh = 0; Kmh <= 240; Kmh += 10)
	{
		const float T = static_cast<float>(Kmh) / 240.0f;
		const float AngleRad = FMath::DegreesToRadians(StartDeg + T * SweepDeg);
		const FVector2D Dir(FMath::Cos(AngleRad), FMath::Sin(AngleRad));
		const bool bMajor = (Kmh % 20 == 0);
		const bool bRedZone = (Kmh >= 180);

		const float InnerR = bMajor ? (Radius - 17.0f) : (Radius - 10.0f);
		const float OuterR = Radius - 4.0f;
		FCanvasLineItem Tick(Center + Dir * InnerR, Center + Dir * OuterR);
		Tick.SetColor(bRedZone ? FLinearColor(0.95f, 0.24f, 0.20f, 0.95f) : FLinearColor(0.92f, 0.94f, 0.98f, bMajor ? 0.95f : 0.55f));
		Tick.LineThickness = bMajor ? 2.4f : 1.3f;
		Canvas->DrawItem(Tick);

		if (Kmh % 40 == 0)
		{
			DrawCenteredText(
				FString::FromInt(Kmh),
				Center + Dir * (Radius - 32.0f),
				GEngine->GetSmallFont(),
				bRedZone ? FLinearColor(1.0f, 0.35f, 0.30f, 1.0f) : FLinearColor(0.88f, 0.90f, 0.95f, 0.95f),
				0.95f
			);
		}
	}

	// Analog red needle
	const float NeedleT = SpeedKmh / 240.0f;
	const float NeedleRad = FMath::DegreesToRadians(StartDeg + NeedleT * SweepDeg);
	const FVector2D NeedleDir(FMath::Cos(NeedleRad), FMath::Sin(NeedleRad));
	FCanvasLineItem Needle(Center - NeedleDir * 18.0f, Center + NeedleDir * (Radius - 14.0f));
	Needle.SetColor(FLinearColor(0.96f, 0.22f, 0.16f, 1.0f));
	Needle.LineThickness = 3.5f;
	Canvas->DrawItem(Needle);

	// Center cap
	DrawFilledCircle(Center, 10.0f, FLinearColor(0.18f, 0.20f, 0.24f, 1.0f), 20);
	DrawCircleOutline(Center, 10.0f, 1.8f, FLinearColor(0.92f, 0.26f, 0.20f, 0.95f), 20);

	// Digital km/h + gear readout at bottom of dial
	DrawCenteredText(
		FString::Printf(TEXT("%d"), FMath::RoundToInt(SpeedKmh)),
		FVector2D(Center.X, Center.Y + 40.0f),
		GEngine->GetLargeFont(),
		FLinearColor::White,
		1.35f
	);
	DrawCenteredText(TEXT("km/h"), FVector2D(Center.X, Center.Y + 60.0f), GEngine->GetSmallFont(), FLinearColor(0.70f, 0.74f, 0.80f, 1.0f), 0.95f);

	const FString GearStr = !Vehicle ? TEXT("PEŠO") : (Gear < 0 ? TEXT("R") : (Gear == 0 ? TEXT("N") : FString::FromInt(Gear)));
	DrawCenteredText(
		GearStr,
		FVector2D(Center.X, Center.Y - 34.0f),
		GEngine->GetMediumFont(),
		Vehicle ? FLinearColor(0.25f, 0.85f, 1.0f, 1.0f) : FLinearColor(0.65f, 0.92f, 0.55f, 1.0f),
		1.1f
	);

	// RPM bar underneath speedometer
	const float BarW = 160.0f;
	const float BarH = 7.0f;
	const float BarX = Center.X - BarW * 0.5f;
	const float BarY = Center.Y + Radius + 10.0f;
	DrawRect(FLinearColor(0.10f, 0.12f, 0.16f, 0.85f), BarX, BarY, BarW, BarH);
	const float RpmFrac = FMath::Clamp(RPM / FMath::Max(1.0f, MaxRPM), 0.0f, 1.0f);
	const FLinearColor RpmCol = (RpmFrac > 0.82f) ? FLinearColor(0.95f, 0.22f, 0.18f, 1.0f) : FLinearColor(0.22f, 0.78f, 0.96f, 1.0f);
	DrawRect(RpmCol, BarX, BarY, BarW * RpmFrac, BarH);

	const FString VehicleLabel = Vehicle
		? FString::Printf(TEXT("%s%s"), *Vehicle->GetDisplayName(), Vehicle->AreHeadlightsOn() ? TEXT("  [SVETLÁ]") : TEXT(""))
		: TEXT("Peší režim — Rimavská Sobota");
	DrawCenteredText(VehicleLabel, FVector2D(Center.X, BarY + 20.0f), GEngine->GetSmallFont(), FLinearColor(0.95f, 0.96f, 0.98f, 0.95f), 1.0f);
}

void ARSHUD::DrawPromptsAndStatus(const ARSPlayerController* PC)
{
	if (!PC)
	{
		return;
	}

	// Proximity [E] Enter Vehicle prompt
	if (const ARSVehiclePawn* Nearby = PC->GetNearbyEnterableVehicle())
	{
		const FString Prompt = FString::Printf(TEXT("[E] Nastúpiť: %s"), *Nearby->GetDisplayName());
		const float BoxW = 320.0f;
		const float BoxH = 42.0f;
		const FVector2D BoxPos((Canvas->SizeX - BoxW) * 0.5f, Canvas->SizeY - 120.0f);
		DrawRect(FLinearColor(0.05f, 0.07f, 0.10f, 0.84f), BoxPos.X, BoxPos.Y, BoxW, BoxH);
		DrawCenteredText(Prompt, FVector2D(Canvas->SizeX * 0.5f, BoxPos.Y + BoxH * 0.5f), GEngine->GetMediumFont(), FLinearColor(1.0f, 0.88f, 0.34f, 1.0f), 1.05f);
	}

	// Status toast at top-center
	const float Alpha = PC->GetStatusToastAlpha();
	if (Alpha > 0.01f)
	{
		const FString Toast = PC->GetStatusToast();
		const float BoxW = 680.0f;
		const float BoxH = 38.0f;
		const FVector2D BoxPos((Canvas->SizeX - BoxW) * 0.5f, 26.0f);
		DrawRect(FLinearColor(0.04f, 0.06f, 0.09f, 0.78f * Alpha), BoxPos.X, BoxPos.Y, BoxW, BoxH);
		DrawCenteredText(Toast, FVector2D(Canvas->SizeX * 0.5f, BoxPos.Y + BoxH * 0.5f), GEngine->GetMediumFont(), FLinearColor(1.0f, 1.0f, 1.0f, Alpha), 0.95f);
	}
}

FString ARSHUD::ResolveDistrictName(const FVector& WorldLocCm) const
{
	const float Xm = WorldLocCm.X * 0.01f;
	const float Zm = WorldLocCm.Y * 0.01f;

	if (FVector2D::Distance(FVector2D(Xm, Zm), FVector2D(-335.0f, -85.0f)) < 190.0f) return TEXT("Hlavné námestie");
	if (FVector2D::Distance(FVector2D(Xm, Zm), FVector2D(-165.0f, 102.0f)) < 160.0f) return TEXT("Dom Kultúry / Centrum");
	if (FVector2D::Distance(FVector2D(Xm, Zm), FVector2D(-70.0f, 0.0f)) < 150.0f)    return TEXT("Kaufland / Centrum");
	if (FVector2D::Distance(FVector2D(Xm, Zm), FVector2D(-108.0f, 945.0f)) < 260.0f) return TEXT("JYSK / Tesco zóna");
	if (FVector2D::Distance(FVector2D(Xm, Zm), FVector2D(-1433.0f, -64.0f)) < 260.0f) return TEXT("Zimný štadión");
	if (Xm < -650.0f && Zm > -150.0f && Zm < 650.0f)                                 return TEXT("Sídlisko Západ");
	if (Xm > 220.0f && Zm < 380.0f && Zm > -420.0f)                                  return TEXT("Sídlisko Rimava");
	if (Zm < -600.0f)                                                                return TEXT("Sobôtka / I/16");
	if (Zm > 1100.0f)                                                                return TEXT("Smer Kurinec");
	if (Xm > 700.0f)                                                                 return TEXT("Chrenovisko / Stanica");
	return TEXT("Rimavská Sobota");
}
