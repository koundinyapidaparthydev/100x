import { sha256 } from "@noble/hashes/sha256";
import { bytesToHex } from "@noble/hashes/utils";
export function createHash(name: string) {
  if (name !== "sha256") throw Error("Only SHA-256 supported");
  return {
    update: (input: string) => ({
      digest: (format: string) => {
        if (format !== "hex") throw Error("Expected hex");
        return bytesToHex(sha256(input));
      },
    }),
  };
}
