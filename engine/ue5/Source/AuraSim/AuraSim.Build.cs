// Presentation-gate spike A: UE5 module rules linking the engine-agnostic
// AuraSim static libraries. The libs are built once per platform by CMake
// (see build_godot_extension.sh pattern; UE CI builds them with the same
// toolchain the plugin uses) and consumed here as external link targets.
using System.IO;
using UnrealBuildTool;

public class AuraSim : ModuleRules
{
	public AuraSim(ReadOnlyTargetRules Target) : base(Target)
	{
		PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;

		PublicDependencyModuleNames.AddRange(new string[]
			{ "Core", "Engine", "CoreUObject" });

		// Repository root (engine/ue5/Source/AuraSim -> up 4 levels).
		string RepoRoot = Path.GetFullPath(Path.Combine(
			ModuleDirectory, "..", "..", "..", ".."));

		string LibDir = Path.Combine(RepoRoot, "build", "ue5",
			Target.Platform.ToString());
		string IncRoot = Path.Combine(RepoRoot, "src");
		string BridgeInc = Path.Combine(RepoRoot, "engine", "godot");

		PublicIncludePaths.AddRange(new string[] { IncRoot, BridgeInc });

		foreach (string lib in new string[]
		         { "aura_sim", "aura_world", "aura_rt", "aura_core" })
		{
			PublicAdditionalLibraries.Add(Path.Combine(LibDir,
				"lib" + lib + ".a"));
		}
		// Jolt is linked PRIVATE inside aura_jolt for the 6-DOF chassis; the
		// planar loop here needs no third-party link-time deps.
	}
}
