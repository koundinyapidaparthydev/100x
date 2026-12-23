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

// No session signing or credential creation in the static build.
export function unavailable(): never { throw Error("Unavailable in the public sandbox") }
export { unavailable as createHmac, unavailable as randomBytes, unavailable as timingSafeEqual }
