#pragma once

#include "CoreMinimal.h"
#include "GameFramework/PlayerController.h"
#include "RSPlayerController.generated.h"

class ARSPedestrianCharacter;
class ARSVehiclePawn;

UCLASS()
class GTA_RIMAVSKASOBOTA_API ARSPlayerController : public APlayerController
{
	GENERATED_BODY()

public:
	ARSPlayerController();

	virtual void BeginPlay() override;
	virtual void SetupInputComponent() override;
	virtual void PlayerTick(float DeltaTime) override;

	UFUNCTION(BlueprintCallable, Category = "RS Controls")
	void ToggleEnterExitVehicle();

	UFUNCTION(BlueprintCallable, Category = "RS Controls")
	void SwitchToNextVehicle();

	UFUNCTION(BlueprintCallable, Category = "RS Controls")
	void ToggleFullMap();

	UFUNCTION(BlueprintPure, Category = "RS Controls")
	ARSVehiclePawn* GetCurrentVehicle() const { return CurrentVehicle; }

	UFUNCTION(BlueprintPure, Category = "RS Controls")
	ARSVehiclePawn* GetNearbyEnterableVehicle() const { return NearbyVehicle; }

	UFUNCTION(BlueprintPure, Category = "RS Controls")
	bool IsFullMapOpen() const { return bFullMapOpen; }

	UFUNCTION(BlueprintPure, Category = "RS Controls")
	FString GetStatusToast() const { return StatusToast; }

	UFUNCTION(BlueprintPure, Category = "RS Controls")
	float GetStatusToastAlpha() const;

	void ShowStatusToast(const FString& Message, float DurationSec = 3.0f);

private:
	ARSVehiclePawn* FindNearestVehicle(float MaxDistanceCm) const;
	void EnterVehicle(ARSVehiclePawn* Vehicle);
	void ExitVehicle();

	UPROPERTY()
	TObjectPtr<ARSPedestrianCharacter> SavedPedestrian;

	UPROPERTY()
	TObjectPtr<ARSVehiclePawn> CurrentVehicle;

	UPROPERTY()
	TObjectPtr<ARSVehiclePawn> NearbyVehicle;

	bool bFullMapOpen = false;
	int32 SwitchVehicleIndex = -1;
	FString StatusToast;
	float StatusToastTimer = 0.0f;
};
