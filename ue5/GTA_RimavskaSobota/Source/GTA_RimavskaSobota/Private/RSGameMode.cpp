#include "RSGameMode.h"

#include "Engine/World.h"
#include "EngineUtils.h"
#include "GameFramework/PlayerStart.h"
#include "RSHUD.h"
#include "RSPedestrianCharacter.h"
#include "RSPlayerController.h"
#include "RSVehiclePawn.h"

ARSGameMode::ARSGameMode()
{
	DefaultPawnClass = ARSPedestrianCharacter::StaticClass();
	PlayerControllerClass = ARSPlayerController::StaticClass();
	HUDClass = ARSHUD::StaticClass();
}

void ARSGameMode::BeginPlay()
{
	Super::BeginPlay();
	SpawnInitialRimavskaSobotaFleet();
}

void ARSGameMode::SpawnInitialRimavskaSobotaFleet()
{
	UWorld* World = GetWorld();
	if (!World)
	{
		return;
	}

	// Don't duplicate if level builder already placed the 4 vehicles cleanly on Hlavné námestie
	for (TActorIterator<ARSVehiclePawn> It(World); It; ++It)
	{
		return;
	}

	// Anchor fleet directly to Hlavné námestie open cobblestone plaza PlayerStart!
	FVector PlazaOrigin(-33500.0f, -6000.0f, 180.0f);
	for (TActorIterator<APlayerStart> It(World); It; ++It)
	{
		PlazaOrigin = It->GetActorLocation();
		break;
	}

	struct FCarSpawnDef
	{
		ERSVehicleModel Model;
		FVector OffsetCm;
		float YawDeg;
	};

	// Lined up neatly on the open Hlavné námestie promenade directly in front of Kostol sv. Jána Krstiteľa
	const FCarSpawnDef Fleet[4] = {
		{ ERSVehicleModel::Skoda120GLS,  FVector(-600.0f, -750.0f, 0.0f), -12.0f },
		{ ERSVehicleModel::Tatra603,     FVector(   0.0f, -750.0f, 0.0f), -12.0f },
		{ ERSVehicleModel::SkodaTAZ1203, FVector( 600.0f, -750.0f, 0.0f), -12.0f },
		{ ERSVehicleModel::Lada1200,     FVector(1200.0f, -750.0f, 0.0f), -12.0f }
	};

	FActorSpawnParameters Params;
	Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AdjustIfPossibleButAlwaysSpawn;

	for (const FCarSpawnDef& Def : Fleet)
	{
		const float X = PlazaOrigin.X + Def.OffsetCm.X;
		const float Y = PlazaOrigin.Y + Def.OffsetCm.Y;
		float GroundZ = PlazaOrigin.Z - 90.0f;

		// Trace downward from just 4m above plaza level (NEVER from 200m high where a tree/roof could be hit!)
		FHitResult Hit;
		if (World->LineTraceSingleByChannel(Hit, FVector(X, Y, PlazaOrigin.Z + 400.0f), FVector(X, Y, PlazaOrigin.Z - 1200.0f), ECC_Visibility))
		{
			if (FMath::Abs(Hit.ImpactPoint.Z - GroundZ) < 250.0f)
			{
				GroundZ = Hit.ImpactPoint.Z;
			}
		}

		const FVector SpawnLoc(X, Y, GroundZ + 74.0f);
		if (ARSVehiclePawn* Car = World->SpawnActor<ARSVehiclePawn>(ARSVehiclePawn::StaticClass(), SpawnLoc, FRotator(0.0f, Def.YawDeg, 0.0f), Params))
		{
			Car->ConfigureModel(Def.Model);
		}
	}
}
