#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "RSGameMode.generated.h"

/**
 * Default GameMode for GTA: Rimavská Sobota (UE 5.5).
 * Automatically sets PedestrianCharacter, RSPlayerController, and RSHUD,
 * and spawns Škoda 120 GLS, Tatra 603, Škoda TAZ 1203, and Lada 1200 on Hlavné námestie.
 */
UCLASS()
class GTA_RIMAVSKASOBOTA_API ARSGameMode : public AGameModeBase
{
	GENERATED_BODY()

public:
	ARSGameMode();

protected:
	virtual void BeginPlay() override;

private:
	void SpawnInitialRimavskaSobotaFleet();
};
