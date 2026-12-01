#include "RSPedestrianCharacter.h"

#include "Camera/CameraComponent.h"
#include "Components/CapsuleComponent.h"
#include "Components/InputComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/Controller.h"
#include "GameFramework/SpringArmComponent.h"
#include "UObject/ConstructorHelpers.h"

ARSPedestrianCharacter::ARSPedestrianCharacter()
{
	PrimaryActorTick.bCanEverTick = false;

	GetCapsuleComponent()->InitCapsuleSize(38.0f, 88.0f);

	bUseControllerRotationPitch = false;
	bUseControllerRotationYaw = false;
	bUseControllerRotationRoll = false;

	UCharacterMovementComponent* MoveComp = GetCharacterMovement();
	MoveComp->bOrientRotationToMovement = true;
	MoveComp->RotationRate = FRotator(0.0f, 540.0f, 0.0f);
	MoveComp->JumpZVelocity = 420.0f;
	MoveComp->AirControl = 0.25f;
	MoveComp->MaxWalkSpeed = WalkSpeed;
	MoveComp->MaxStepHeight = 45.0f;

	CameraBoom = CreateDefaultSubobject<USpringArmComponent>(TEXT("CameraBoom"));
	CameraBoom->SetupAttachment(RootComponent);
	CameraBoom->TargetArmLength = 340.0f;
	CameraBoom->SetRelativeLocation(FVector(0.0f, 0.0f, 58.0f));
	CameraBoom->bUsePawnControlRotation = true;
	CameraBoom->bEnableCameraLag = true;
	CameraBoom->CameraLagSpeed = 11.0f;

	FollowCamera = CreateDefaultSubobject<UCameraComponent>(TEXT("FollowCamera"));
	FollowCamera->SetupAttachment(CameraBoom, USpringArmComponent::SocketName);
	FollowCamera->bUsePawnControlRotation = false;

	static ConstructorHelpers::FObjectFinder<UStaticMesh> CylMesh(TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
	static ConstructorHelpers::FObjectFinder<UStaticMesh> SphereMesh(TEXT("/Engine/BasicShapes/Sphere.Sphere"));

	PlaceholderBody = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("PlaceholderBody"));
	PlaceholderBody->SetupAttachment(RootComponent);
	PlaceholderBody->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	if (CylMesh.Succeeded())
	{
		PlaceholderBody->SetStaticMesh(CylMesh.Object);
	}
	PlaceholderBody->SetRelativeLocation(FVector(0.0f, 0.0f, -12.0f));
	PlaceholderBody->SetRelativeScale3D(FVector(0.48f, 0.34f, 1.35f));

	PlaceholderHead = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("PlaceholderHead"));
	PlaceholderHead->SetupAttachment(RootComponent);
	PlaceholderHead->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	if (SphereMesh.Succeeded())
	{
		PlaceholderHead->SetStaticMesh(SphereMesh.Object);
	}
	PlaceholderHead->SetRelativeLocation(FVector(0.0f, 0.0f, 68.0f));
	PlaceholderHead->SetRelativeScale3D(FVector(0.28f, 0.28f, 0.30f));
}

void ARSPedestrianCharacter::BeginPlay()
{
	Super::BeginPlay();

	// If user assigned a real SkeletalMesh (e.g. UE5 Manny/Quinn), hide placeholder geometry
	const bool bHasSkel = (GetMesh() && GetMesh()->GetSkeletalMeshAsset() != nullptr);
	if (PlaceholderBody) PlaceholderBody->SetVisibility(!bHasSkel);
	if (PlaceholderHead) PlaceholderHead->SetVisibility(!bHasSkel);
}

void ARSPedestrianCharacter::SetupPlayerInputComponent(UInputComponent* PlayerInputComponent)
{
	Super::SetupPlayerInputComponent(PlayerInputComponent);

	PlayerInputComponent->BindAxis(TEXT("Throttle"), this, &ARSPedestrianCharacter::MoveForward);
	PlayerInputComponent->BindAxis(TEXT("Steer"), this, &ARSPedestrianCharacter::MoveRight);
	PlayerInputComponent->BindAxis(TEXT("LookRight"), this, &ARSPedestrianCharacter::TurnRate);
	PlayerInputComponent->BindAxis(TEXT("LookUp"), this, &ARSPedestrianCharacter::LookUpRate);

	PlayerInputComponent->BindAction(TEXT("HandbrakeOrJump"), IE_Pressed, this, &ACharacter::Jump);
	PlayerInputComponent->BindAction(TEXT("HandbrakeOrJump"), IE_Released, this, &ACharacter::StopJumping);
	PlayerInputComponent->BindAction(TEXT("Sprint"), IE_Pressed, this, &ARSPedestrianCharacter::StartSprint);
	PlayerInputComponent->BindAction(TEXT("Sprint"), IE_Released, this, &ARSPedestrianCharacter::StopSprint);
	PlayerInputComponent->BindAction(TEXT("ToggleCamera"), IE_Pressed, this, &ARSPedestrianCharacter::CycleCameraDistance);
}

void ARSPedestrianCharacter::MoveForward(float Value)
{
	if (Controller && FMath::Abs(Value) > KINDA_SMALL_NUMBER)
	{
		const FRotator YawRot(0.0f, Controller->GetControlRotation().Yaw, 0.0f);
		const FVector Dir = FRotationMatrix(YawRot).GetUnitAxis(EAxis::X);
		AddMovementInput(Dir, Value);
	}
}

void ARSPedestrianCharacter::MoveRight(float Value)
{
	if (Controller && FMath::Abs(Value) > KINDA_SMALL_NUMBER)
	{
		const FRotator YawRot(0.0f, Controller->GetControlRotation().Yaw, 0.0f);
		const FVector Dir = FRotationMatrix(YawRot).GetUnitAxis(EAxis::Y);
		AddMovementInput(Dir, Value);
	}
}

void ARSPedestrianCharacter::TurnRate(float Value)
{
	AddControllerYawInput(Value);
}

void ARSPedestrianCharacter::LookUpRate(float Value)
{
	AddControllerPitchInput(-Value);
}

void ARSPedestrianCharacter::StartSprint()
{
	if (GetCharacterMovement())
	{
		GetCharacterMovement()->MaxWalkSpeed = SprintSpeed;
	}
}

void ARSPedestrianCharacter::StopSprint()
{
	if (GetCharacterMovement())
	{
		GetCharacterMovement()->MaxWalkSpeed = WalkSpeed;
	}
}

void ARSPedestrianCharacter::CycleCameraDistance()
{
	const float Distances[3] = { 340.0f, 520.0f, 180.0f };
	CameraZoomIndex = (CameraZoomIndex + 1) % 3;
	if (CameraBoom)
	{
		CameraBoom->TargetArmLength = Distances[CameraZoomIndex];
	}
}

void ARSPedestrianCharacter::SetPedestrianActive(bool bActive, const FVector& NewLocation)
{
	SetActorHiddenInGame(!bActive);
	SetActorEnableCollision(bActive);
	SetActorTickEnabled(bActive);

	if (bActive)
	{
		SetActorLocation(NewLocation, false, nullptr, ETeleportType::TeleportPhysics);
		if (GetCharacterMovement())
		{
			GetCharacterMovement()->SetMovementMode(MOVE_Walking);
		}
	}
	else if (GetCharacterMovement())
	{
		GetCharacterMovement()->StopMovementImmediately();
		GetCharacterMovement()->DisableMovement();
	}
}
