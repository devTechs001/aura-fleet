#include "AuraSimLoopComponent.h"

using namespace aura::engine;

UAuraSimLoopComponent::UAuraSimLoopComponent()
{
	PrimaryComponentTick.bCanEverTick = true;
}

bool UAuraSimLoopComponent::LoadWorld(const FString& WorldJsonPath,
                                      const FString& VehicleDefPath,
                                      int32 AgentCount)
{
	std::string Error;
	bLoaded = Bridge.loadWorld(
		TCHAR_TO_UTF8(*WorldJsonPath), TCHAR_TO_UTF8(*VehicleDefPath),
		AgentCount, Error);
	if (!bLoaded)
	{
		UE_LOG(LogTemp, Error, TEXT("AuraSim LoadWorld failed: %s"),
		       *FString(Error.c_str()));
	}
	return bLoaded;
}

void UAuraSimLoopComponent::StepSeconds(float Dt)
{
	if (bLoaded)
	{
		Bridge.stepFrame(static_cast<double>(Dt));
	}
}

int32 UAuraSimLoopComponent::GetAgentCount() const
{
	return Bridge.agentCount();
}

float UAuraSimLoopComponent::GetAgentSpeed(int32 Index) const
{
	return static_cast<float>(Bridge.agentSpeed(Index));
}

float UAuraSimLoopComponent::GetAgentDistance(int32 Index) const
{
	return static_cast<float>(Bridge.agentDistance(Index));
}

void UAuraSimLoopComponent::GetAgentPose(int32 Index,
                                         FVector2D& OutPosition,
                                         double& OutYawDeg) const
{
	double X = 0.0, Y = 0.0, Yaw = 0.0;
	Bridge.agentPose(Index, X, Y, Yaw);
	OutPosition = FVector2D(X, Y);
	OutYawDeg = FMath::RadiansToDegrees(Yaw);
}
