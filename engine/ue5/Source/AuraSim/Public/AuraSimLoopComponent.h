// Presentation-gate spike A: UE5 actor component wrapping the engine-agnostic
// SimLoopBridge (the same pure core the Godot GDExtension wraps). The
// simulation is authoritative; UE only reads poses/telemetry per frame.
#pragma once

#include "CoreMinimal.h"
#include "Components/ActorComponent.h"
#include "AuraSimLoopComponent.generated.h"

class UAuraSimLoopComponent : public UActorComponent
{
	GENERATED_BODY()

public:
	UAuraSimLoopComponent();

	/** Load the road-network world + vehicle definition (absolute or
	    platform-data-relative paths). */
	UFUNCTION(BlueprintCallable, Category = "AuraSim")
	bool LoadWorld(const FString& WorldJsonPath, const FString& VehicleDefPath,
	               int32 AgentCount);

	/** Advance one presentation frame (call from the owner's Tick). */
	UFUNCTION(BlueprintCallable, Category = "AuraSim")
	void StepSeconds(float Dt);

	UFUNCTION(BlueprintPure, Category = "AuraSim")
	int32 GetAgentCount() const;

	UFUNCTION(BlueprintPure, Category = "AuraSim")
	float GetAgentSpeed(int32 Index) const;

	UFUNCTION(BlueprintPure, Category = "AuraSim")
	float GetAgentDistance(int32 Index) const;

	/** Agent pose in the planar world (x east, y lateral) + yaw (deg). */
	UFUNCTION(BlueprintPure, Category = "AuraSim")
	void GetAgentPose(int32 Index, FVector2D& OutPosition,
	                  double& OutYawDeg) const;

private:
	aura::engine::SimLoopBridge Bridge;
	bool bLoaded = false;
};
