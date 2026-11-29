import { apiClient } from './client'
import { ApiError } from './errors'
import type {
  FinishPasskeyAssertionRequest,
  FinishPasskeyAttestationRequest,
  Passkey,
  PublicKeyCredentialCreationOptionsDto,
  PublicKeyCredentialDescriptorDto,
  PublicKeyCredentialRequestOptionsDto,
  SigninResponse,
} from './types'

export async function beginPasskeyAttestation(): Promise<PublicKeyCredentialCreationOptionsDto> {
  return apiClient<PublicKeyCredentialCreationOptionsDto>(
    '/passkeys/attestation',
    { method: 'GET' },
  )
}

export async function finishPasskeyAttestation(
  request: FinishPasskeyAttestationRequest,
): Promise<Passkey> {
  return apiClient<Passkey>('/passkeys/attestation', {
    method: 'POST',
    body: request,
  })
}

export async function beginPasskeyAssertion(): Promise<PublicKeyCredentialRequestOptionsDto> {
  return apiClient<PublicKeyCredentialRequestOptionsDto>(
    '/passkeys/assertion',
    {
      method: 'GET',
    },
  )
}

export async function finishPasskeyAssertion(
  request: FinishPasskeyAssertionRequest,
): Promise<SigninResponse> {
  return apiClient<SigninResponse>('/passkeys/assertion', {
    method: 'POST',
    body: request,
  })
}

export function isPasskeySupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.isSecureContext &&
    typeof PublicKeyCredential !== 'undefined' &&
    typeof navigator.credentials?.create === 'function' &&
    typeof navigator.credentials?.get === 'function'
  )
}

export async function isConditionalPasskeySupported(): Promise<boolean> {
  if (
    !isPasskeySupported() ||
    typeof PublicKeyCredential.isConditionalMediationAvailable !== 'function'
  ) {
    return false
  }

  try {
    return await PublicKeyCredential.isConditionalMediationAvailable()
  } catch {
    return false
  }
}

function decodeBase64Url(value: string): Uint8Array<ArrayBuffer> {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/')
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')
  return Uint8Array.from(atob(padded), (character) => character.charCodeAt(0))
}

function encodeBase64Url(value: BufferSource): string {
  const bytes = ArrayBuffer.isView(value)
    ? new Uint8Array(value.buffer, value.byteOffset, value.byteLength)
    : new Uint8Array(value)
  let binary = ''
  for (const byte of bytes) {
    binary += String.fromCharCode(byte)
  }
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/u, '')
}

function toNativeDescriptor(
  descriptor: PublicKeyCredentialDescriptorDto,
): PublicKeyCredentialDescriptor {
  return { ...descriptor, id: decodeBase64Url(descriptor.id) }
}

function toNativeCreationOptions(
  options: PublicKeyCredentialCreationOptionsDto,
): PublicKeyCredentialCreationOptions {
  return {
    ...options,
    challenge: decodeBase64Url(options.challenge),
    user: { ...options.user, id: decodeBase64Url(options.user.id) },
    excludeCredentials: options.excludeCredentials.map(toNativeDescriptor),
  }
}

function toNativeRequestOptions(
  options: PublicKeyCredentialRequestOptionsDto,
): PublicKeyCredentialRequestOptions {
  return {
    ...options,
    challenge: decodeBase64Url(options.challenge),
    allowCredentials: options.allowCredentials?.map(toNativeDescriptor),
  }
}

function serializeCredential(credential: PublicKeyCredential) {
  return {
    id: credential.id,
    rawId: encodeBase64Url(credential.rawId),
    type: 'public-key' as const,
    authenticatorAttachment: credential.authenticatorAttachment ?? undefined,
  }
}

export async function registerPasskey(name?: string): Promise<Passkey | null> {
  const options = await beginPasskeyAttestation()
  const credential = (await navigator.credentials.create({
    publicKey: toNativeCreationOptions(options),
  })) as PublicKeyCredential | null
  if (!credential) return null

  const response = credential.response as AuthenticatorAttestationResponse
  return finishPasskeyAttestation({
    name: name?.trim(),
    ...serializeCredential(credential),
    response: {
      clientDataJSON: encodeBase64Url(response.clientDataJSON),
      attestationObject: encodeBase64Url(response.attestationObject),
      transports: response.getTransports?.() as
        | AuthenticatorTransport[]
        | undefined,
    },
  })
}

export async function signinWithPasskey(
  mediation: CredentialMediationRequirement = 'required',
): Promise<SigninResponse | null> {
  const options = await beginPasskeyAssertion()
  const credential = (await navigator.credentials.get({
    publicKey: toNativeRequestOptions(options),
    mediation,
  })) as PublicKeyCredential | null
  if (!credential) return null

  const response = credential.response as AuthenticatorAssertionResponse
  if (!response.userHandle) {
    throw new Error('userHandle is required')
  }

  return finishPasskeyAssertion({
    ...serializeCredential(credential),
    response: {
      clientDataJSON: encodeBase64Url(response.clientDataJSON),
      authenticatorData: encodeBase64Url(response.authenticatorData),
      signature: encodeBase64Url(response.signature),
      userHandle: encodeBase64Url(response.userHandle),
    },
  })
}

export function getPasskeyErrorMessage(
  error: unknown,
  operation: 'register' | 'signin',
): string {
  if (
    operation === 'register' &&
    error instanceof ApiError &&
    error.status === 409
  ) {
    return 'このパスキーはすでに登録されています。'
  }
  const action = operation === 'register' ? '登録' : 'サインイン'
  return `パスキーでの${action}に失敗しました。もう一度お試しください。`
}
