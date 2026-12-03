#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "RSPedestrianCharacter.generated.h"

class USpringArmComponent;
class UCameraComponent;
class UStaticMeshComponent;

UCLASS()
class GTA_RIMAVSKASOBOTA_API ARSPedestrianCharacter : public ACharacter
{
	GENERATED_BODY()

public:
	ARSPedestrianCharacter();

	virtual void Tick(float DeltaTime) override;
	virtual void SetupPlayerInputComponent(UInputComponent* PlayerInputComponent) override;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "RS Pedestrian|Camera")
	TObjectPtr<USpringArmComponent> CameraBoom;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "RS Pedestrian|Camera")
	TObjectPtr<UCameraComponent> FollowCamera;

	/** Auto-loaded sculpted humanoid mesh (/Game/Vehicles/Char_Pedestrian). */
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "RS Pedestrian|Visuals")
	TObjectPtr<UStaticMeshComponent> CustomCharacterMesh;

	/** Simple placeholder torso/head visual shown automatically until a SkeletalMesh or CustomCharacterMesh is assigned. */
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "RS Pedestrian|Visuals")
	TObjectPtr<UStaticMeshComponent> PlaceholderBody;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "RS Pedestrian|Visuals")
	TObjectPtr<UStaticMeshComponent> PlaceholderHead;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "RS Pedestrian|Movement")
	float WalkSpeed = 240.0f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "RS Pedestrian|Movement")
	float SprintSpeed = 580.0f;

	void SetPedestrianActive(bool bActive, const FVector& NewLocation = FVector::ZeroVector);

protected:
	virtual void BeginPlay() override;

	void MoveForward(float Value);
	void MoveRight(float Value);
	void TurnRate(float Value);
	void LookUpRate(float Value);
	void StartSprint();
	void StopSprint();
	void CycleCameraDistance();

private:
	int32 CameraZoomIndex = 0;
};
