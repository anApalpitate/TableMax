export function readTrusted(path: string): Promise<Buffer>;

export function readAcceptedRuntime(
  candidatePath: string,
  proofPath: string,
): Promise<{
  root: string;
  workerSha256: string;
  mappingSha256: string;
  installerSha256: string;
  installerBytes: number;
  installationProofSha256: string;
}>;
