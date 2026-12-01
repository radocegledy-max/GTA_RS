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

		if (Target.Platform == UnrealTargetPlatform.Mac)
		{
			bOverrideBuildEnvironment = true;
			AdditionalCompilerArguments = "-Wno-unknown-warning-option -Wno-deprecated-literal-operator -Wno-deprecated-declarations -Wno-nan-infinity-disabled -Wno-nontrivial-memcall -Wno-enum-constexpr-conversion -Wno-unused-but-set-variable -Wno-single-bit-bitfield-constant-conversion -Wno-deprecated-builtins";
		}
	}
}
