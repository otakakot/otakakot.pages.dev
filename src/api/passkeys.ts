import { apiClient } from './client'
import { ApiError } from './errors'
import type {
  FinishPasskeyAssertionRequest,
  FinishPasskeyAttestationRequest,
  Passkey,
  PasskeysResponse,
  PublicKeyCredentialCreationOptionsDto,
  PublicKeyCredentialDescriptorDto,
  PublicKeyCredentialRequestOptionsDto,
  SigninResponse,
} from './types'

export async function listPasskeys(): Promise<PasskeysResponse> {
  return apiClient<PasskeysResponse>('/passkeys', { method: 'GET' })
}

export async function deletePasskey(id: string): Promise<void> {
  return apiClient<void>(`/passkeys/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}

export async function signalUnknownPasskey(
  passkey: Pick<Passkey, 'credential_id'>,
): Promise<boolean> {
  if (
    typeof PublicKeyCredential === 'undefined' ||
    typeof PublicKeyCredential.signalUnknownCredential !== 'function' ||
    !passkey.credential_id
  ) {
    return false
  }

  let timeoutId: number | undefined
  try {
    await Promise.race([
      PublicKeyCredential.signalUnknownCredential({
        rpId: window.location.hostname,
        credentialId: passkey.credential_id,
      }),
      new Promise<never>((_, reject) => {
        timeoutId = window.setTimeout(() => {
          reject(new Error('passkey manager signal timed out'))
        }, 3000)
      }),
    ])
    return true
  } catch (error) {
    console.warn('failed to signal passkey deletion:', error)
    return false
  } finally {
    if (timeoutId !== undefined) {
      window.clearTimeout(timeoutId)
    }
  }
}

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

function getBrowserName(): string {
  const userAgent = navigator.userAgent
  if (userAgent.includes('Edg/') || userAgent.includes('EdgiOS')) return 'Edge'
  if (userAgent.includes('OPR/') || userAgent.includes('OPiOS')) return 'Opera'
  if (userAgent.includes('SamsungBrowser')) return 'Samsung Internet'
  if (userAgent.includes('CriOS')) return 'Chrome'
  if (userAgent.includes('FxiOS') || userAgent.includes('Firefox/'))
    return 'Firefox'
  if (userAgent.includes('Chrome/')) return 'Chrome'
  if (userAgent.includes('Safari/')) return 'Safari'
  return 'ブラウザ'
}

function getDeviceName(): string {
  const userAgent = navigator.userAgent
  if (userAgent.includes('iPhone')) return 'iPhone'
  if (
    userAgent.includes('iPad') ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  ) {
    return 'iPad'
  }
  if (userAgent.includes('Android')) return 'Android'
  if (userAgent.includes('CrOS')) return 'ChromeOS'
  if (userAgent.includes('Macintosh')) return 'Mac'
  if (userAgent.includes('Windows')) return 'Windows PC'
  if (userAgent.includes('Linux')) return 'Linux PC'
  return 'デバイス'
}

export function getDefaultPasskeyName(): string {
  if (typeof navigator === 'undefined') return 'パスキー'
  return `${getBrowserName()} (${getDeviceName()})`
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
  const passkeyName = name?.trim() || getDefaultPasskeyName()
  const options = await beginPasskeyAttestation()
  const credential = (await navigator.credentials.create({
    publicKey: toNativeCreationOptions(options),
  })) as PublicKeyCredential | null
  if (!credential) return null

  const response = credential.response as AuthenticatorAttestationResponse
  return finishPasskeyAttestation({
    name: passkeyName,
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
