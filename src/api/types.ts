export interface SigninRequest {
  email: string
  password: string
}

export interface SigninResponse {
  user_id: string
}

export interface StartSignupRequest {
  email: string
}

export interface StartSignupResponse {
  session_id: string
  expires_in: number
}

export interface SignupRequest {
  session_id: string
  code: string
  password: string
}

export interface SignupResponse {
  user_id: string
}

export interface MeResponse {
  user_id: string
}

export interface PublicKeyCredentialRpEntityDto {
  id: string
  name: string
}

export interface PublicKeyCredentialUserEntityDto {
  id: string
  name: string
  displayName: string
}

export interface PublicKeyCredentialParametersDto {
  type: 'public-key'
  alg: number
}

export interface PublicKeyCredentialDescriptorDto {
  id: string
  type: 'public-key'
  transports?: AuthenticatorTransport[]
}

export interface AuthenticatorSelectionCriteriaDto {
  authenticatorAttachment?: AuthenticatorAttachment
  residentKey: ResidentKeyRequirement
  requireResidentKey: boolean
  userVerification: UserVerificationRequirement
}

export interface PublicKeyCredentialCreationOptionsDto {
  rp: PublicKeyCredentialRpEntityDto
  user: PublicKeyCredentialUserEntityDto
  challenge: string
  pubKeyCredParams: PublicKeyCredentialParametersDto[]
  timeout: number
  excludeCredentials: PublicKeyCredentialDescriptorDto[]
  authenticatorSelection: AuthenticatorSelectionCriteriaDto
  attestation: AttestationConveyancePreference
}

export interface AuthenticatorAttestationResponseDto {
  clientDataJSON: string
  attestationObject: string
  transports?: AuthenticatorTransport[]
}

export interface FinishPasskeyAttestationRequest {
  name?: string
  id: string
  // Required by the API even though optional in openapi.yaml.
  rawId: string
  type: 'public-key'
  authenticatorAttachment?: string
  response: AuthenticatorAttestationResponseDto
}

export interface Passkey {
  id: string
  credential_id: string
  name: string
  created_at: string
  last_used_at?: string | null
}

export interface PasskeysResponse {
  passkeys: Passkey[]
}

export interface PublicKeyCredentialRequestOptionsDto {
  challenge: string
  rpId: string
  timeout: number
  userVerification: UserVerificationRequirement
  allowCredentials?: PublicKeyCredentialDescriptorDto[]
}

export interface AuthenticatorAssertionResponseDto {
  clientDataJSON: string
  authenticatorData: string
  signature: string
  // Required by the API for discoverable assertions.
  userHandle: string
}

export interface FinishPasskeyAssertionRequest {
  id: string
  // Required by the API even though optional in openapi.yaml.
  rawId: string
  type: 'public-key'
  authenticatorAttachment?: string
  response: AuthenticatorAssertionResponseDto
}

export interface ApiErrorResponse {
  message?: string
  error?: string
}
