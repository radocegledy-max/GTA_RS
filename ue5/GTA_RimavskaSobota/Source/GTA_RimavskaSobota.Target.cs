using UnrealBuildTool;
using System.Collections.Generic;

public class GTA_RimavskaSobotaTarget : TargetRules
{
	public GTA_RimavskaSobotaTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Game;
		DefaultBuildSettings = BuildSettingsVersion.V5;
		IncludeOrderVersion = EngineIncludeOrderVersion.Unreal5_5;
		ExtraModuleNames.Add("GTA_RimavskaSobota");
	}
}
