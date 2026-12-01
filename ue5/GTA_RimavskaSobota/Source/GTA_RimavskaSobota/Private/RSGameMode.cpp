#include "RSGameMode.h"

#include "Engine/World.h"
#include "EngineUtils.h"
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

	// Don't duplicate if designer already placed custom vehicle Blueprints in the level
	for (TActorIterator<ARSVehiclePawn> It(World); It; ++It)
	{
		return;
	}

	struct FCarSpawnDef
	{
		ERSVehicleModel Model;
		FVector XY_Cm;
		float YawDeg;
	};

	// Parked neatly along Hlavné námestie right near PlayerStart (-32500, -13500)
	const FCarSpawnDef Fleet[4] = {
		{ ERSVehicleModel::Skoda120GLS,  FVector(-32800.0f, -13950.0f, 0.0f), 15.0f },
		{ ERSVehicleModel::Tatra603,     FVector(-32050.0f, -13750.0f, 0.0f), 15.0f },
		{ ERSVehicleModel::SkodaTAZ1203, FVector(-31300.0f, -13550.0f, 0.0f), 15.0f },
		{ ERSVehicleModel::Lada1200,     FVector(-30550.0f, -13350.0f, 0.0f), 15.0f }
	};

	FActorSpawnParameters Params;
	Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AdjustIfPossibleButAlwaysSpawn;

	for (const FCarSpawnDef& Def : Fleet)
	{
		// Raycast straight down to exact road/terrain height so cars land cleanly on Hlavné námestie
		FVector SpawnLoc(Def.XY_Cm.X, Def.XY_Cm.Y, 300.0f);
		FHitResult Hit;
		if (World->LineTraceSingleByChannel(Hit, FVector(Def.XY_Cm.X, Def.XY_Cm.Y, 20000.0f), FVector(Def.XY_Cm.X, Def.XY_Cm.Y, -10000.0f), ECC_Visibility))
		{
			SpawnLoc.Z = Hit.ImpactPoint.Z + 105.0f;
		}

		if (ARSVehiclePawn* Car = World->SpawnActor<ARSVehiclePawn>(ARSVehiclePawn::StaticClass(), SpawnLoc, FRotator(0.0f, Def.YawDeg, 0.0f), Params))
		{
			Car->ConfigureModel(Def.Model);
		}
	}
}
