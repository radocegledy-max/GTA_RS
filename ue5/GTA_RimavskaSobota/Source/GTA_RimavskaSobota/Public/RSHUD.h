#pragma once

#include "CoreMinimal.h"
#include "GameFramework/HUD.h"
#include "RSHUD.generated.h"

class UTexture2D;
class ARSPlayerController;
class ARSVehiclePawn;

/**
 * Native UE 5.5 Canvas HUD inspired by Humenné Simulator:
 *  - Bottom-left: Circular live-tracking OSM Minimap of Rimavská Sobota + district name
 *  - Bottom-right: Round analog 0-240 km/h speedometer with red needle, digital readout, gear & RPM
 *  - Center-bottom: Contextual [E] Enter Vehicle prompt + toast notifications
 *  - [M] Full-screen interactive Rimavská Sobota city map overlay
 */
UCLASS()
class GTA_RIMAVSKASOBOTA_API ARSHUD : public AHUD
{
	GENERATED_BODY()

public:
	ARSHUD();

	virtual void BeginPlay() override;
	virtual void DrawHUD() override;

protected:
	void DrawCircularMinimap(const FVector& PlayerLoc, float PlayerYawDeg);
	void DrawFullCityMap(const FVector& PlayerLoc, float PlayerYawDeg);
	void DrawAnalogSpeedometer(const ARSVehiclePawn* Vehicle);
	void DrawPromptsAndStatus(const ARSPlayerController* PC);

	void DrawFilledCircle(const FVector2D& Center, float Radius, const FLinearColor& Color, int32 Segments = 48);
	void DrawCircleOutline(const FVector2D& Center, float Radius, float Thickness, const FLinearColor& Color, int32 Segments = 48);
	void DrawCenteredText(const FString& Text, const FVector2D& CenterPos, UFont* Font, const FLinearColor& Color, float Scale = 1.0f);

	FString ResolveDistrictName(const FVector& WorldLocCm) const;

private:
	UPROPERTY()
	TObjectPtr<UTexture2D> MinimapTexture;

	// Matches ue5/GIS_Data/terrain_metadata.json exact 4032m x 4032m bounds
	static constexpr float MapHalfSpanCm = 201600.0f;
	static constexpr float MapFullSpanCm = 403200.0f;
};
