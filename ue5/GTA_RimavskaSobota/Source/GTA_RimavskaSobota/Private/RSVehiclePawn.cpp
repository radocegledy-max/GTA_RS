#include "RSVehiclePawn.h"

#include "Camera/CameraComponent.h"
#include "Components/BoxComponent.h"
#include "Components/InputComponent.h"
#include "Components/SpotLightComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/CollisionProfile.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "GameFramework/SpringArmComponent.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "UObject/ConstructorHelpers.h"

ARSVehiclePawn::ARSVehiclePawn()
{
	PrimaryActorTick.bCanEverTick = true;

	ChassisCollider = CreateDefaultSubobject<UBoxComponent>(TEXT("ChassisCollider"));
	ChassisCollider->InitBoxExtent(FVector(205.0f, 82.0f, 42.0f));
	ChassisCollider->SetCollisionProfileName(UCollisionProfile::PhysicsActor_ProfileName);
	ChassisCollider->SetSimulatePhysics(true);
	ChassisCollider->SetEnableGravity(true);
	ChassisCollider->SetLinearDamping(0.18f);
	ChassisCollider->SetAngularDamping(1.8f);
	RootComponent = ChassisCollider;

	static ConstructorHelpers::FObjectFinder<UStaticMesh> CubeMesh(TEXT("/Engine/BasicShapes/Cube.Cube"));
	static ConstructorHelpers::FObjectFinder<UStaticMesh> CylMesh(TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));

	CustomBodyMesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("CustomBodyMesh"));
	CustomBodyMesh->SetupAttachment(ChassisCollider);
	CustomBodyMesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);

	PlaceholderBodyMesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("PlaceholderBodyMesh"));
	PlaceholderBodyMesh->SetupAttachment(ChassisCollider);
	PlaceholderBodyMesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	if (CubeMesh.Succeeded())
	{
		PlaceholderBodyMesh->SetStaticMesh(CubeMesh.Object);
	}
	PlaceholderBodyMesh->SetRelativeLocation(FVector(0.0f, 0.0f, 6.0f));
	PlaceholderBodyMesh->SetRelativeScale3D(FVector(4.1f, 1.62f, 0.62f));

	PlaceholderCabinMesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("PlaceholderCabinMesh"));
	PlaceholderCabinMesh->SetupAttachment(ChassisCollider);
	PlaceholderCabinMesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	if (CubeMesh.Succeeded())
	{
		PlaceholderCabinMesh->SetStaticMesh(CubeMesh.Object);
	}
	PlaceholderCabinMesh->SetRelativeLocation(FVector(-15.0f, 0.0f, 54.0f));
	PlaceholderCabinMesh->SetRelativeScale3D(FVector(2.15f, 1.42f, 0.52f));

	const TCHAR* WheelNames[4] = { TEXT("Wheel_FL"), TEXT("Wheel_FR"), TEXT("Wheel_RL"), TEXT("Wheel_RR") };
	for (int32 i = 0; i < 4; ++i)
	{
		UStaticMeshComponent* Wheel = CreateDefaultSubobject<UStaticMeshComponent>(WheelNames[i]);
		Wheel->SetupAttachment(ChassisCollider);
		Wheel->SetCollisionEnabled(ECollisionEnabled::NoCollision);
		if (CylMesh.Succeeded())
		{
			Wheel->SetStaticMesh(CylMesh.Object);
		}
		Wheel->SetRelativeRotation(FRotator(0.0f, 0.0f, 90.0f));
		Wheel->SetRelativeScale3D(FVector(0.62f, 0.62f, 0.24f));
		WheelMeshes.Add(Wheel);
	}

	ChaseSpringArm = CreateDefaultSubobject<USpringArmComponent>(TEXT("ChaseSpringArm"));
	ChaseSpringArm->SetupAttachment(ChassisCollider);
	ChaseSpringArm->TargetArmLength = 520.0f;
	ChaseSpringArm->SetRelativeLocation(FVector(0.0f, 0.0f, 105.0f));
	ChaseSpringArm->SetRelativeRotation(FRotator(-14.0f, 0.0f, 0.0f));
	ChaseSpringArm->bEnableCameraLag = true;
	ChaseSpringArm->CameraLagSpeed = 9.0f;
	ChaseSpringArm->bEnableCameraRotationLag = true;
	ChaseSpringArm->CameraRotationLagSpeed = 7.0f;
	ChaseSpringArm->bDoCollisionTest = true;

	ChaseCamera = CreateDefaultSubobject<UCameraComponent>(TEXT("ChaseCamera"));
	ChaseCamera->SetupAttachment(ChaseSpringArm, USpringArmComponent::SocketName);

	HoodCamera = CreateDefaultSubobject<UCameraComponent>(TEXT("HoodCamera"));
	HoodCamera->SetupAttachment(ChassisCollider);
	HoodCamera->SetRelativeLocation(FVector(35.0f, -26.0f, 88.0f));
	HoodCamera->SetActive(false);

	LeftHeadlight = CreateDefaultSubobject<USpotLightComponent>(TEXT("LeftHeadlight"));
	LeftHeadlight->SetupAttachment(ChassisCollider);
	LeftHeadlight->SetRelativeLocation(FVector(205.0f, -56.0f, 12.0f));
	LeftHeadlight->SetIntensity(0.0f);
	LeftHeadlight->SetOuterConeAngle(36.0f);
	LeftHeadlight->SetAttenuationRadius(3600.0f);
	LeftHeadlight->SetLightColor(FLinearColor(1.0f, 0.94f, 0.78f));

	RightHeadlight = CreateDefaultSubobject<USpotLightComponent>(TEXT("RightHeadlight"));
	RightHeadlight->SetupAttachment(ChassisCollider);
	RightHeadlight->SetRelativeLocation(FVector(205.0f, 56.0f, 12.0f));
	RightHeadlight->SetIntensity(0.0f);
	RightHeadlight->SetOuterConeAngle(36.0f);
	RightHeadlight->SetAttenuationRadius(3600.0f);
	RightHeadlight->SetLightColor(FLinearColor(1.0f, 0.94f, 0.78f));
}

void ARSVehiclePawn::BeginPlay()
{
	Super::BeginPlay();
	ConfigureModel(VehicleModel);
	ApplyCameraMode();
}

void ARSVehiclePawn::ConfigureModel(ERSVehicleModel InModel)
{
	VehicleModel = InModel;
	FLinearColor PaintColor(0.84f, 0.24f, 0.14f, 1.0f);
	FVector BodyScale(4.10f, 1.62f, 0.62f);
	FVector CabinScale(2.15f, 1.42f, 0.52f);
	FVector CabinOffset(-15.0f, 0.0f, 54.0f);

	const TCHAR* BodyAssetPath = TEXT("/Game/Vehicles/Car_Skoda120GLS.Car_Skoda120GLS");

	switch (VehicleModel)
	{
	case ERSVehicleModel::Skoda120GLS:
		DisplayName = TEXT("Škoda 120 GLS");
		BodyAssetPath = TEXT("/Game/Vehicles/Car_Skoda120GLS.Car_Skoda120GLS");
		VehicleMassKg = 885.0f;
		TopSpeedKmh = 150.0f;
		MaxEngineForce = 680000.0f;
		MaxRPM = 5800.0f;
		WheelbaseHalf = 120.0f;
		TrackHalf = 77.0f;
		LateralGrip = 7.4f;
		PaintColor = FLinearColor(0.85f, 0.23f, 0.14f, 1.0f); // Červená Rallye
		break;

	case ERSVehicleModel::Tatra603:
		DisplayName = TEXT("Tatra 603 V8");
		BodyAssetPath = TEXT("/Game/Vehicles/Car_Tatra603.Car_Tatra603");
		VehicleMassKg = 1510.0f;
		TopSpeedKmh = 175.0f;
		MaxEngineForce = 1280000.0f;
		MaxRPM = 5200.0f;
		WheelbaseHalf = 138.0f;
		TrackHalf = 84.0f;
		LateralGrip = 6.9f;
		BodyScale = FVector(4.85f, 1.84f, 0.64f);
		CabinScale = FVector(2.65f, 1.62f, 0.56f);
		CabinOffset = FVector(-20.0f, 0.0f, 56.0f);
		PaintColor = FLinearColor(0.06f, 0.07f, 0.09f, 1.0f); // Čierna limuzína
		break;

	case ERSVehicleModel::SkodaTAZ1203:
		DisplayName = TEXT("Škoda TAZ 1203");
		BodyAssetPath = TEXT("/Game/Vehicles/Car_TAZ1203.Car_TAZ1203");
		VehicleMassKg = 1210.0f;
		TopSpeedKmh = 115.0f;
		MaxEngineForce = 760000.0f;
		MaxRPM = 5000.0f;
		WheelbaseHalf = 116.0f;
		TrackHalf = 82.0f;
		LateralGrip = 6.6f;
		BodyScale = FVector(4.40f, 1.78f, 0.90f);
		CabinScale = FVector(4.25f, 1.72f, 0.84f);
		CabinOffset = FVector(0.0f, 0.0f, 76.0f);
		PaintColor = FLinearColor(0.26f, 0.48f, 0.68f, 1.0f); // Modrá dodávka
		break;

	case ERSVehicleModel::Lada1200:
		DisplayName = TEXT("Lada 1200 (Žiguli)");
		BodyAssetPath = TEXT("/Game/Vehicles/Car_Lada1200.Car_Lada1200");
		VehicleMassKg = 955.0f;
		TopSpeedKmh = 144.0f;
		MaxEngineForce = 740000.0f;
		MaxRPM = 5900.0f;
		WheelbaseHalf = 121.0f;
		TrackHalf = 77.0f;
		LateralGrip = 8.0f;
		BodyScale = FVector(4.06f, 1.61f, 0.64f);
		CabinScale = FVector(2.05f, 1.44f, 0.54f);
		CabinOffset = FVector(-12.0f, 0.0f, 55.0f);
		PaintColor = FLinearColor(0.88f, 0.82f, 0.64f, 1.0f); // Krémová béžová
		break;
	}

	ChassisCollider->SetMassOverrideInKg(NAME_None, VehicleMassKg, true);
	// UE5 gravity is 980 cm/s^2 -> each wheel bears ~245 * MassKg at rest (~50% compression)
	SpringStiffness = VehicleMassKg * 620.0f;
	SpringDamper = VehicleMassKg * 85.0f;
	BrakeForce = VehicleMassKg * 750.0f;

	// Auto-load sculpted 3D car body & classic tire/rim wheel meshes imported by build_rimavska_sobota_v2.py
	if (CustomBodyMesh)
	{
		if (UStaticMesh* SculptedBody = LoadObject<UStaticMesh>(nullptr, BodyAssetPath))
		{
			CustomBodyMesh->SetStaticMesh(SculptedBody);
			CustomBodyMesh->SetRelativeLocation(FVector(0.0f, 0.0f, -6.0f));
			CustomBodyMesh->SetRelativeScale3D(FVector(1.0f));
		}
	}
	if (UStaticMesh* SculptedWheel = LoadObject<UStaticMesh>(nullptr, TEXT("/Game/Vehicles/Car_Wheel.Car_Wheel")))
	{
		bUsingCustomWheel = true;
		for (UStaticMeshComponent* Wheel : WheelMeshes)
		{
			if (Wheel)
			{
				Wheel->SetStaticMesh(SculptedWheel);
				Wheel->SetRelativeScale3D(FVector(1.0f));
				Wheel->SetRelativeRotation(FRotator::ZeroRotator);
			}
		}
	}

	const bool bHasCustom = (CustomBodyMesh && CustomBodyMesh->GetStaticMesh() != nullptr);
	PlaceholderBodyMesh->SetVisibility(!bHasCustom);
	PlaceholderCabinMesh->SetVisibility(!bHasCustom);
	PlaceholderBodyMesh->SetRelativeScale3D(BodyScale);
	PlaceholderCabinMesh->SetRelativeScale3D(CabinScale);
	PlaceholderCabinMesh->SetRelativeLocation(CabinOffset);

	ApplyPaintColor(PaintColor);
}

void ARSVehiclePawn::ApplyPaintColor(const FLinearColor& PaintColor)
{
	if (PlaceholderBodyMesh && PlaceholderBodyMesh->GetNumMaterials() > 0)
	{
		if (UMaterialInstanceDynamic* MID = PlaceholderBodyMesh->CreateAndSetMaterialInstanceDynamic(0))
		{
			MID->SetVectorParameterValue(TEXT("BaseColor"), PaintColor);
			MID->SetVectorParameterValue(TEXT("Color"), PaintColor);
		}
	}
	if (PlaceholderCabinMesh && PlaceholderCabinMesh->GetNumMaterials() > 0)
	{
		if (UMaterialInstanceDynamic* MID = PlaceholderCabinMesh->CreateAndSetMaterialInstanceDynamic(0))
		{
			MID->SetVectorParameterValue(TEXT("BaseColor"), FLinearColor(0.08f, 0.12f, 0.16f, 1.0f));
			MID->SetVectorParameterValue(TEXT("Color"), FLinearColor(0.08f, 0.12f, 0.16f, 1.0f));
		}
	}
}

void ARSVehiclePawn::SetupPlayerInputComponent(UInputComponent* PlayerInputComponent)
{
	Super::SetupPlayerInputComponent(PlayerInputComponent);

	PlayerInputComponent->BindAxis(TEXT("Throttle"), this, &ARSVehiclePawn::InputThrottle);
	PlayerInputComponent->BindAxis(TEXT("Steer"), this, &ARSVehiclePawn::InputSteer);
	PlayerInputComponent->BindAxis(TEXT("LookRight"), this, &ARSVehiclePawn::InputLookRight);
	PlayerInputComponent->BindAxis(TEXT("LookUp"), this, &ARSVehiclePawn::InputLookUp);

	PlayerInputComponent->BindAction(TEXT("HandbrakeOrJump"), IE_Pressed, this, &ARSVehiclePawn::InputHandbrakePressed);
	PlayerInputComponent->BindAction(TEXT("HandbrakeOrJump"), IE_Released, this, &ARSVehiclePawn::InputHandbrakeReleased);
	PlayerInputComponent->BindAction(TEXT("ToggleCamera"), IE_Pressed, this, &ARSVehiclePawn::CycleCameraMode);
	PlayerInputComponent->BindAction(TEXT("ToggleHeadlights"), IE_Pressed, this, &ARSVehiclePawn::ToggleHeadlights);
	PlayerInputComponent->BindAction(TEXT("Horn"), IE_Pressed, this, &ARSVehiclePawn::InputHorn);
}

void ARSVehiclePawn::InputThrottle(float Value)
{
	ThrottleInput = FMath::Clamp(Value, -1.0f, 1.0f);
}

void ARSVehiclePawn::InputSteer(float Value)
{
	SteerInput = FMath::Clamp(Value, -1.0f, 1.0f);
}

void ARSVehiclePawn::InputLookRight(float Value)
{
	if (FMath::Abs(Value) > KINDA_SMALL_NUMBER)
	{
		OrbitYawOffset = FMath::Fmod(OrbitYawOffset + Value * 1.8f, 360.0f);
	}
}

void ARSVehiclePawn::InputLookUp(float Value)
{
	if (FMath::Abs(Value) > KINDA_SMALL_NUMBER)
	{
		OrbitPitchOffset = FMath::Clamp(OrbitPitchOffset - Value * 1.4f, -45.0f, 12.0f);
	}
}

void ARSVehiclePawn::InputHandbrakePressed() { bHandbrake = true; }
void ARSVehiclePawn::InputHandbrakeReleased() { bHandbrake = false; }

void ARSVehiclePawn::InputHorn()
{
	UE_LOG(LogTemp, Log, TEXT("[GTA-RS] %s: TU-TUUUT!"), *DisplayName);
}

void ARSVehiclePawn::CycleCameraMode()
{
	const uint8 Next = (static_cast<uint8>(CameraMode) + 1) % 3;
	CameraMode = static_cast<ERSVehicleCameraMode>(Next);
	OrbitYawOffset = 0.0f;
	OrbitPitchOffset = -14.0f;
	ApplyCameraMode();
}

void ARSVehiclePawn::ApplyCameraMode()
{
	switch (CameraMode)
	{
	case ERSVehicleCameraMode::Chase:
		ChaseCamera->SetActive(true);
		HoodCamera->SetActive(false);
		ChaseSpringArm->TargetArmLength = 520.0f;
		ChaseSpringArm->SetRelativeLocation(FVector(0.0f, 0.0f, 110.0f));
		break;
	case ERSVehicleCameraMode::Hood:
		ChaseCamera->SetActive(false);
		HoodCamera->SetActive(true);
		break;
	case ERSVehicleCameraMode::Cinematic:
		ChaseCamera->SetActive(true);
		HoodCamera->SetActive(false);
		ChaseSpringArm->TargetArmLength = 780.0f;
		ChaseSpringArm->SetRelativeLocation(FVector(0.0f, 0.0f, 170.0f));
		break;
	}
}

void ARSVehiclePawn::ToggleHeadlights()
{
	bHeadlightsOn = !bHeadlightsOn;
	const float Intensity = bHeadlightsOn ? 55000.0f : 0.0f;
	LeftHeadlight->SetIntensity(Intensity);
	RightHeadlight->SetIntensity(Intensity);
}

void ARSVehiclePawn::OnDriverEntered()
{
	bDriverInside = true;
	bHandbrake = false;
	OrbitYawOffset = 0.0f;
	OrbitPitchOffset = -14.0f;
	ApplyCameraMode();
}

void ARSVehiclePawn::OnDriverExited()
{
	bDriverInside = false;
	ThrottleInput = 0.0f;
	SteerInput = 0.0f;
	bHandbrake = true;
}

FVector ARSVehiclePawn::GetSafeExitLocation() const
{
	const FVector ActorLoc = GetActorLocation();
	const FVector RightVec = GetActorRightVector();

	// Try left (driver) door first, then right door
	const FVector Candidates[2] = {
		ActorLoc - RightVec * 195.0f + FVector(0.0f, 0.0f, 80.0f),
		ActorLoc + RightVec * 195.0f + FVector(0.0f, 0.0f, 80.0f)
	};

	FCollisionQueryParams Params(SCENE_QUERY_STAT(VehicleExit), false, this);
	for (const FVector& Cand : Candidates)
	{
		FHitResult Hit;
		if (GetWorld()->LineTraceSingleByChannel(Hit, Cand + FVector(0, 0, 120.0f), Cand - FVector(0, 0, 350.0f), ECC_Visibility, Params))
		{
			return Hit.ImpactPoint + FVector(0.0f, 0.0f, 96.0f);
		}
	}
	return ActorLoc + FVector(0.0f, 0.0f, 180.0f);
}

void ARSVehiclePawn::Tick(float DeltaTime)
{
	Super::Tick(DeltaTime);

	UpdateSuspensionAndDrive(DeltaTime);
	UpdateTelemetry(DeltaTime);

	if (bDriverInside && CameraMode != ERSVehicleCameraMode::Hood)
	{
		// Slowly recenter orbit yaw when driving forward
		if (FMath::Abs(CurrentSpeedKmh) > 8.0f)
		{
			OrbitYawOffset = FMath::FInterpTo(OrbitYawOffset, 0.0f, DeltaTime, 1.8f);
		}
		ChaseSpringArm->SetRelativeRotation(FRotator(OrbitPitchOffset, OrbitYawOffset, 0.0f));
	}
}

void ARSVehiclePawn::UpdateSuspensionAndDrive(float DeltaTime)
{
	if (!ChassisCollider || !ChassisCollider->IsSimulatingPhysics())
	{
		return;
	}

	const FTransform Tm = GetActorTransform();
	const FVector Up = Tm.GetUnitAxis(EAxis::Z);
	const FVector Forward = Tm.GetUnitAxis(EAxis::X);
	const FVector Right = Tm.GetUnitAxis(EAxis::Y);
	const FVector Vel = ChassisCollider->GetPhysicsLinearVelocity();
	const float ForwardSpeedCmS = FVector::DotProduct(Vel, Forward);
	const float ForwardSpeedKmh = ForwardSpeedCmS * 0.036f;

	const FVector WheelOffsets[4] = {
		FVector(WheelbaseHalf, -TrackHalf, -18.0f),
		FVector(WheelbaseHalf,  TrackHalf, -18.0f),
		FVector(-WheelbaseHalf, -TrackHalf, -18.0f),
		FVector(-WheelbaseHalf,  TrackHalf, -18.0f)
	};

	FCollisionQueryParams QueryParams(SCENE_QUERY_STAT(WheelRaycast), false, this);
	int32 GroundedWheels = 0;

	const float MaxTrace = RestLength + WheelRadius;
	WheelSpinAngle += (ForwardSpeedCmS / FMath::Max(1.0f, WheelRadius)) * DeltaTime * (180.0f / PI);

	for (int32 i = 0; i < 4; ++i)
	{
		const FVector AnchorWorld = Tm.TransformPosition(WheelOffsets[i]);
		const FVector TraceEnd = AnchorWorld - Up * MaxTrace;

		FHitResult Hit;
		const bool bHit = GetWorld()->LineTraceSingleByChannel(Hit, AnchorWorld, TraceEnd, ECC_Visibility, QueryParams);

		float VisualDrop = RestLength;
		if (bHit)
		{
			++GroundedWheels;
			const float Dist = Hit.Distance;
			const float Compression = FMath::Clamp(1.0f - (Dist - WheelRadius) / RestLength, 0.0f, 1.0f);
			const float CompVel = (Compression - PrevWheelCompression[i]) / FMath::Max(DeltaTime, 0.004f);
			PrevWheelCompression[i] = Compression;

			// Spring + Damper upward suspension force (already in UE5 kg*cm/s^2 units)
			const float SuspForce = FMath::Clamp(Compression * SpringStiffness + CompVel * SpringDamper, 0.0f, VehicleMassKg * 1800.0f);
			ChassisCollider->AddForceAtLocation(Up * SuspForce, AnchorWorld);

			// Lateral tire grip (lower grip on rear wheels during handbrake for GTA drift!)
			const FVector WheelVel = ChassisCollider->GetPhysicsLinearVelocityAtPoint(AnchorWorld);
			const float SideSpeed = FVector::DotProduct(WheelVel, Right);
			const bool bIsRear = (i >= 2);
			const float GripFactor = (bHandbrake && bIsRear) ? (LateralGrip * 0.22f) : LateralGrip;
			const FVector LatForce = -Right * SideSpeed * (VehicleMassKg * GripFactor * 0.25f);
			ChassisCollider->AddForceAtLocation(LatForce, AnchorWorld);

			// Rear-wheel drive force (authentic RWD for Škoda 120, Tatra 603, TAZ 1203, Lada 1200)
			if (bDriverInside && bIsRear)
			{
				const bool bBraking = (ThrottleInput < -0.1f && ForwardSpeedKmh > 4.0f) || (ThrottleInput > 0.1f && ForwardSpeedKmh < -4.0f);
				if (bHandbrake)
				{
					const FVector Drag = -Forward * FMath::Sign(ForwardSpeedCmS) * BrakeForce * 0.65f;
					ChassisCollider->AddForceAtLocation(Drag, AnchorWorld);
				}
				else if (bBraking)
				{
					const FVector BrakeVec = -Forward * FMath::Sign(ForwardSpeedCmS) * BrakeForce * FMath::Abs(ThrottleInput);
					ChassisCollider->AddForceAtLocation(BrakeVec, AnchorWorld);
				}
				else if (FMath::Abs(ThrottleInput) > 0.02f)
				{
					const float SpeedRatio = FMath::Abs(ForwardSpeedKmh) / FMath::Max(1.0f, TopSpeedKmh);
					const float ReverseCap = (ThrottleInput < 0.0f && ForwardSpeedKmh < -36.0f) ? 0.0f : 1.0f;
					const float TorqueFalloff = FMath::Clamp(1.15f - SpeedRatio * 0.95f, 0.08f, 1.0f) * ReverseCap;
					ChassisCollider->AddForceAtLocation(Forward * ThrottleInput * MaxEngineForce * 0.5f * TorqueFalloff, AnchorWorld);
				}
			}
			else if (!bDriverInside && FMath::Abs(ForwardSpeedCmS) > 5.0f)
			{
				// Parked handbrake holds car on Rimavská Sobota hills
				ChassisCollider->AddForceAtLocation(-Forward * ForwardSpeedCmS * VehicleMassKg * 1.4f, AnchorWorld);
			}

			VisualDrop = FMath::Clamp(Dist - WheelRadius, 8.0f, RestLength);
		}
		else
		{
			PrevWheelCompression[i] = 0.0f;
		}

		if (WheelMeshes.IsValidIndex(i) && WheelMeshes[i])
		{
			const float SteerYaw = (i < 2) ? (SteerInput * 28.0f) : 0.0f;
			WheelMeshes[i]->SetRelativeLocation(WheelOffsets[i] - FVector(0.0f, 0.0f, VisualDrop));
			const float WheelRoll = bUsingCustomWheel ? 0.0f : 90.0f;
			const float SpinPitch = bUsingCustomWheel ? -WheelSpinAngle : WheelSpinAngle;
			WheelMeshes[i]->SetRelativeRotation(FRotator(SpinPitch, SteerYaw, WheelRoll));
		}
	}

	// Responsive yaw steering scaled by speed
	if (bDriverInside && GroundedWheels >= 2 && FMath::Abs(ForwardSpeedCmS) > 35.0f)
	{
		const float DirSign = (ForwardSpeedCmS >= 0.0f) ? 1.0f : -1.0f;
		const float SpeedFactor = FMath::Clamp(FMath::Abs(ForwardSpeedKmh) / 28.0f, 0.25f, 1.0f);
		const float HighSpeedDamp = FMath::Clamp(1.0f - (FMath::Abs(ForwardSpeedKmh) / 240.0f), 0.38f, 1.0f);
		const float TurnRate = SteerInput * DirSign * SpeedFactor * HighSpeedDamp * (bHandbrake ? 2.4f : 1.75f);
		ChassisCollider->AddTorqueInRadians(Up * TurnRate * VehicleMassKg * 260000.0f);
	}

	// Upright stabilizer prevents parked or driving vehicles from tipping over
	if (Up.Z < 0.72f)
	{
		ChassisCollider->AddTorqueInRadians(FVector::CrossProduct(Up, FVector::UpVector) * VehicleMassKg * 320000.0f);
	}
}

void ARSVehiclePawn::UpdateTelemetry(float DeltaTime)
{
	const FVector Vel = ChassisCollider ? ChassisCollider->GetPhysicsLinearVelocity() : FVector::ZeroVector;
	const float ForwardCmS = FVector::DotProduct(Vel, GetActorForwardVector());
	const float AbsKmh = FMath::Abs(ForwardCmS) * 0.036f;
	CurrentSpeedKmh = FMath::FInterpTo(CurrentSpeedKmh, AbsKmh, DeltaTime, 12.0f);

	if (ForwardCmS < -30.0f)
	{
		CurrentGear = -1;
	}
	else if (AbsKmh < 1.5f && FMath::Abs(ThrottleInput) < 0.05f)
	{
		CurrentGear = 0;
	}
	else if (AbsKmh < 38.0f)
	{
		CurrentGear = 1;
	}
	else if (AbsKmh < 74.0f)
	{
		CurrentGear = 2;
	}
	else if (AbsKmh < 116.0f)
	{
		CurrentGear = 3;
	}
	else
	{
		CurrentGear = 4;
	}

	const float GearTops[5] = { 10.0f, 40.0f, 78.0f, 120.0f, FMath::Max(130.0f, TopSpeedKmh) };
	const int32 GIdx = FMath::Clamp(FMath::Abs(CurrentGear), 0, 4);
	const float GearRatioNorm = (CurrentGear == 0) ? (FMath::Abs(ThrottleInput) * 0.45f) : FMath::Clamp(AbsKmh / GearTops[GIdx], 0.12f, 1.0f);
	const float TargetRPM = FMath::Lerp(850.0f, MaxRPM * 0.96f, GearRatioNorm);
	CurrentRPM = FMath::FInterpTo(CurrentRPM, TargetRPM, DeltaTime, 9.0f);
}
