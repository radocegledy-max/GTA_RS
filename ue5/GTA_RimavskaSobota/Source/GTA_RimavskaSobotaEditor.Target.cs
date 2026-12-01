using UnrealBuildTool;
using System.Collections.Generic;

public class GTA_RimavskaSobotaEditorTarget : TargetRules
{
	public GTA_RimavskaSobotaEditorTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Editor;
		DefaultBuildSettings = BuildSettingsVersion.V5;
		IncludeOrderVersion = EngineIncludeOrderVersion.Unreal5_5;
		ExtraModuleNames.Add("GTA_RimavskaSobota");
	}
}
