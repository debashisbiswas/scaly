{
  description = "scaly dev environment";

  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixpkgs-unstable";

  outputs =
    { nixpkgs, ... }:
    let
      systems = [
        "aarch64-darwin"
        "x86_64-darwin"
        "aarch64-linux"
        "x86_64-linux"
      ];
      forAllSystems = f: nixpkgs.lib.genAttrs systems (system: f nixpkgs.legacyPackages.${system});
    in
    {
      devShells = forAllSystems (pkgs: {
        default = pkgs.mkShellNoCC {
          packages = [
            # Upstream tests fail in the darwin build sandbox
            # (TestVersionWithoutHostname), and fresh unstable bumps aren't
            # always in the binary cache yet.
            (pkgs.flyctl.overrideAttrs { doCheck = false; })
          ];
        };
      });
    };
}
