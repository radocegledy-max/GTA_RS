#include "RSPlayerController.h"

#include "EngineUtils.h"
#include "RSPedestrianCharacter.h"
#include "RSVehiclePawn.h"

ARSPlayerController::ARSPlayerController()
{
	bAutoManageActiveCameraTarget = true;
}

void ARSPlayerController::BeginPlay()
{
	Super::BeginPlay();
	SavedPedestrian = Cast<ARSPedestrianCharacter>(GetPawn());
	ShowStatusToast(TEXT("Vitaj v Rimavskej Sobote! [E] Nastúpiť do auta | [Tab] Prepni auto | [M] Mapa"), 5.5f);
}

void ARSPlayerController::SetupInputComponent()
{
	Super::SetupInputComponent();
	if (InputComponent)
	{
		InputComponent->BindAction(TEXT("InteractVehicle"), IE_Pressed, this, &ARSPlayerController::ToggleEnterExitVehicle);
		InputComponent->BindAction(TEXT("SwitchVehicle"), IE_Pressed, this, &ARSPlayerController::SwitchToNextVehicle);
		InputComponent->BindAction(TEXT("ToggleMap"), IE_Pressed, this, &ARSPlayerController::ToggleFullMap);
	}
}

void ARSPlayerController::PlayerTick(float DeltaTime)
{
	Super::PlayerTick(DeltaTime);

	if (StatusToastTimer > 0.0f)
	{
		StatusToastTimer = FMath::Max(0.0f, StatusToastTimer - DeltaTime);
	}

	if (!CurrentVehicle)
	{
		NearbyVehicle = FindNearestVehicle(480.0f);
	}
	else
	{
		NearbyVehicle = nullptr;
	}
}

ARSVehiclePawn* ARSPlayerController::FindNearestVehicle(float MaxDistanceCm) const
{
	const APawn* ActivePawn = GetPawn();
	if (!ActivePawn || !GetWorld())
	{
		return nullptr;
	}

	const FVector MyLoc = ActivePawn->GetActorLocation();
	float BestDistSq = MaxDistanceCm * MaxDistanceCm;
	ARSVehiclePawn* Best = nullptr;

	for (TActorIterator<ARSVehiclePawn> It(GetWorld()); It; ++It)
	{
		ARSVehiclePawn* Car = *It;
		if (!Car || Car == CurrentVehicle)
		{
			continue;
		}
		const float DistSq = FVector::DistSquared(MyLoc, Car->GetActorLocation());
		if (DistSq < BestDistSq)
		{
			BestDistSq = DistSq;
			Best = Car;
		}
	}
	return Best;
}

void ARSPlayerController::ToggleEnterExitVehicle()
{
	if (CurrentVehicle)
	{
		ExitVehicle();
		return;
	}

	if (ARSVehiclePawn* Car = FindNearestVehicle(480.0f))
	{
		EnterVehicle(Car);
	}
	else
	{
		ShowStatusToast(TEXT("Podiď bližšie k autu alebo stlač [Tab] pre okamžitý presun do vozidla"), 2.5f);
	}
}

void ARSPlayerController::EnterVehicle(ARSVehiclePawn* Vehicle)
{
	if (!Vehicle)
	{
		return;
	}

	if (ARSPedestrianCharacter* Ped = Cast<ARSPedestrianCharacter>(GetPawn()))
	{
		SavedPedestrian = Ped;
		SavedPedestrian->SetPedestrianActive(false);
	}
	else if (CurrentVehicle && CurrentVehicle != Vehicle)
	{
		CurrentVehicle->OnDriverExited();
	}

	CurrentVehicle = Vehicle;
	NearbyVehicle = nullptr;
	Possess(CurrentVehicle);
	CurrentVehicle->OnDriverEntered();
	ShowStatusToast(FString::Printf(TEXT("Šoféruješ: %s  ([C] Kamera | [L] Svetlá | [Space] Ručná)"), *CurrentVehicle->GetDisplayName()), 3.5f);
}

void ARSPlayerController::ExitVehicle()
{
	if (!CurrentVehicle)
	{
		return;
	}

	const FVector ExitLoc = CurrentVehicle->GetSafeExitLocation();
	const FRotator ExitRot(0.0f, CurrentVehicle->GetActorRotation().Yaw, 0.0f);
	CurrentVehicle->OnDriverExited();
	CurrentVehicle = nullptr;

	if (!SavedPedestrian && GetWorld())
	{
		FActorSpawnParameters Params;
		Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AdjustIfPossibleButAlwaysSpawn;
		SavedPedestrian = GetWorld()->SpawnActor<ARSPedestrianCharacter>(ARSPedestrianCharacter::StaticClass(), ExitLoc, ExitRot, Params);
	}

	if (SavedPedestrian)
	{
		SavedPedestrian->SetPedestrianActive(true, ExitLoc);
		SavedPedestrian->SetActorRotation(ExitRot);
		Possess(SavedPedestrian);
		SetControlRotation(ExitRot);
	}

	ShowStatusToast(TEXT("Peší režim  ([WASD] Chôdza | [Shift] Šprint | [E] Nastúpiť späť)"), 2.8f);
}

void ARSPlayerController::SwitchToNextVehicle()
{
	if (!GetWorld())
	{
		return;
	}

	TArray<ARSVehiclePawn*> AllCars;
	for (TActorIterator<ARSVehiclePawn> It(GetWorld()); It; ++It)
	{
		AllCars.Add(*It);
	}
	if (AllCars.Num() == 0)
	{
		return;
	}

	SwitchVehicleIndex = (SwitchVehicleIndex + 1) % AllCars.Num();
	EnterVehicle(AllCars[SwitchVehicleIndex]);
}

void ARSPlayerController::ToggleFullMap()
{
	bFullMapOpen = !bFullMapOpen;
}

void ARSPlayerController::ShowStatusToast(const FString& Message, float DurationSec)
{
	StatusToast = Message;
	StatusToastTimer = DurationSec;
}

float ARSPlayerController::GetStatusToastAlpha() const
{
	if (StatusToastTimer <= 0.0f) return 0.0f;
	return FMath::Clamp(StatusToastTimer / 0.6f, 0.0f, 1.0f);
}
