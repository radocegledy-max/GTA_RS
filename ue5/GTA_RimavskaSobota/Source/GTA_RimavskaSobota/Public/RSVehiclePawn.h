#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Pawn.h"
#include "RSVehiclePawn.generated.h"

class UBoxComponent;
class UStaticMeshComponent;
class USpringArmComponent;
class UCameraComponent;
class USpotLightComponent;

UENUM(BlueprintType)
enum class ERSVehicleModel : uint8
{
	Skoda120GLS  UMETA(DisplayName = "Škoda 120 GLS (1978)"),
	Tatra603     UMETA(DisplayName = "Tatra 603 V8 (1968)"),
	SkodaTAZ1203 UMETA(DisplayName = "Škoda TAZ 1203 (1975)"),
	Lada1200     UMETA(DisplayName = "Lada 1200 / VAZ 2101 (1973)")
};

UENUM(BlueprintType)
enum class ERSVehicleCameraMode : uint8
{
	Chase,
	Hood,
	Cinematic
};

/**
 * 4-wheel raycast-suspended drivable vehicle pawn ready out of the box in UE 5.5.
 * Supports authentic Škoda 120 GLS, Tatra 603, TAZ 1203, and Lada 1200 specs,
 * plus 1-drag replacement of CustomBodyMesh with any Sketchfab/Fab .glb/.fbx car model.
 */
UCLASS()
class GTA_RIMAVSKASOBOTA_API ARSVehiclePawn : public APawn
{
	GENERATED_BODY()

public:
	ARSVehiclePawn();

	virtual void BeginPlay() override;
	virtual void Tick(float DeltaTime) override;
	virtual void SetupPlayerInputComponent(UInputComponent* PlayerInputComponent) override;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "RS Vehicle")
	ERSVehicleModel VehicleModel = ERSVehicleModel::Skoda120GLS;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "RS Vehicle|Components")
	TObjectPtr<UBoxComponent> ChassisCollider;

	/** Optional high-poly Sketchfab/Fab car mesh — assign any StaticMesh to replace built-in placeholder body automatically. */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "RS Vehicle|Visuals")
	TObjectPtr<UStaticMeshComponent> CustomBodyMesh;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "RS Vehicle|Visuals")
	TObjectPtr<UStaticMeshComponent> PlaceholderBodyMesh;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "RS Vehicle|Visuals")
	TObjectPtr<UStaticMeshComponent> PlaceholderCabinMesh;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "RS Vehicle|Visuals")
	TArray<TObjectPtr<UStaticMeshComponent>> WheelMeshes;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "RS Vehicle|Camera")
	TObjectPtr<USpringArmComponent> ChaseSpringArm;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "RS Vehicle|Camera")
	TObjectPtr<UCameraComponent> ChaseCamera;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "RS Vehicle|Camera")
	TObjectPtr<UCameraComponent> HoodCamera;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "RS Vehicle|Lights")
	TObjectPtr<USpotLightComponent> LeftHeadlight;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "RS Vehicle|Lights")
	TObjectPtr<USpotLightComponent> RightHeadlight;

	UFUNCTION(BlueprintCallable, Category = "RS Vehicle")
	void ConfigureModel(ERSVehicleModel InModel);

	UFUNCTION(BlueprintCallable, Category = "RS Vehicle")
	void CycleCameraMode();

	UFUNCTION(BlueprintCallable, Category = "RS Vehicle")
	void ToggleHeadlights();

	UFUNCTION(BlueprintCallable, Category = "RS Vehicle")
	void OnDriverEntered();

	UFUNCTION(BlueprintCallable, Category = "RS Vehicle")
	void OnDriverExited();

	UFUNCTION(BlueprintPure, Category = "RS Vehicle|Telemetry")
	FString GetDisplayName() const { return DisplayName; }

	UFUNCTION(BlueprintPure, Category = "RS Vehicle|Telemetry")
	float GetSpeedKmh() const { return CurrentSpeedKmh; }

	UFUNCTION(BlueprintPure, Category = "RS Vehicle|Telemetry")
	float GetRPM() const { return CurrentRPM; }

	UFUNCTION(BlueprintPure, Category = "RS Vehicle|Telemetry")
	float GetMaxRPM() const { return MaxRPM; }

	/** -1 = Reverse, 0 = Neutral, 1..4 = Forward gears */
	UFUNCTION(BlueprintPure, Category = "RS Vehicle|Telemetry")
	int32 GetCurrentGear() const { return CurrentGear; }

	UFUNCTION(BlueprintPure, Category = "RS Vehicle|Telemetry")
	bool AreHeadlightsOn() const { return bHeadlightsOn; }

	UFUNCTION(BlueprintPure, Category = "RS Vehicle")
	FVector GetSafeExitLocation() const;

protected:
	void InputThrottle(float Value);
	void InputSteer(float Value);
	void InputLookRight(float Value);
	void InputLookUp(float Value);
	void InputHandbrakePressed();
	void InputHandbrakeReleased();
	void InputHorn();

	void UpdateSuspensionAndDrive(float DeltaTime);
	void UpdateTelemetry(float DeltaTime);
	void ApplyCameraMode();
	void ApplyPaintColor(const FLinearColor& PaintColor);

private:
	FString DisplayName = TEXT("Škoda 120 GLS");
	float VehicleMassKg = 885.0f;
	float TopSpeedKmh = 150.0f;
	float MaxEngineForce = 640000.0f;
	float BrakeForce = 950000.0f;
	float MaxRPM = 5800.0f;
	float WheelbaseHalf = 120.0f;
	float TrackHalf = 74.0f;
	float WheelRadius = 31.0f;
	float RestLength = 42.0f;
	float SpringStiffness = 38000.0f;
	float SpringDamper = 4200.0f;
	float LateralGrip = 7.8f;

	float ThrottleInput = 0.0f;
	float SteerInput = 0.0f;
	bool bHandbrake = false;
	bool bDriverInside = false;
	bool bHeadlightsOn = false;
	ERSVehicleCameraMode CameraMode = ERSVehicleCameraMode::Chase;

	float CurrentSpeedKmh = 0.0f;
	float CurrentRPM = 850.0f;
	int32 CurrentGear = 0;
	float WheelSpinAngle = 0.0f;
	float PrevWheelCompression[4] = { 0.0f, 0.0f, 0.0f, 0.0f };
	float OrbitYawOffset = 0.0f;
	float OrbitPitchOffset = -14.0f;
	bool bUsingCustomWheel = false;
};
