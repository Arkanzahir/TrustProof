-- Freeze and borrower-sign are server-verified, single-use, atomic transitions.
create function public.freeze_agreement_from_challenge(
  p_challenge_id uuid,
  p_user_id uuid,
  p_session_binding text,
  p_request_hash text,
  p_signing_kid text,
  p_agreement_id uuid,
  p_borrower_id uuid,
  p_payload jsonb,
  p_canonical_payload text,
  p_payload_hash text,
  p_token_hash_hex text,
  p_invitation_expires_at timestamptz,
  p_owner_signature_hex text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  challenge public.auth_challenges%rowtype;
  owner_keys public.key_sets%rowtype;
  borrower_keys public.key_sets%rowtype;
begin
  select * into challenge from public.auth_challenges
    where id = p_challenge_id for update;
  if not found or challenge.consumed_at is not null or challenge.expires_at <= now()
     or challenge.user_id <> p_user_id or challenge.session_binding <> p_session_binding
     or challenge.action <> 'freeze_agreement' or challenge.request_hash <> p_request_hash
     or challenge.signing_kid <> p_signing_kid
     or challenge.challenge_message ->> 'requestHash' <> p_request_hash
     or challenge.challenge_message ->> 'action' <> 'freeze_agreement' then
    raise exception using errcode = 'P0001', message = 'challenge_invalid_or_consumed';
  end if;

  if p_user_id = p_borrower_id or p_payload -> 'header' ->> 'agreementId' <> p_agreement_id::text
     or p_payload -> 'header' -> 'owner' ->> 'userId' <> p_user_id::text
     or p_payload -> 'header' -> 'borrower' ->> 'userId' <> p_borrower_id::text
     or p_payload -> 'header' ->> 'version' <> '1'
     or p_token_hash_hex !~ '^[0-9a-f]{64}$'
     or p_owner_signature_hex !~ '^[0-9a-f]{128}$'
     or p_invitation_expires_at <= now()
     or p_invitation_expires_at > now() + interval '24 hours 2 minutes' then
    raise exception using errcode = 'P0001', message = 'agreement_fields_invalid';
  end if;

  if translate(rtrim(encode(extensions.digest(convert_to(p_canonical_payload, 'UTF8'), 'sha256'), 'base64'), '='), '+/', '-_') <> p_payload_hash then
    raise exception using errcode = 'P0001', message = 'payload_hash_invalid';
  end if;

  select * into owner_keys from public.key_sets
    where user_id = p_user_id and revoked_at is null for share;
  select * into borrower_keys from public.key_sets
    where user_id = p_borrower_id and revoked_at is null for share;
  if owner_keys.id is null or borrower_keys.id is null
     or owner_keys.signing_kid <> p_signing_kid
     or p_payload -> 'header' -> 'owner' ->> 'signingKid' <> owner_keys.signing_kid
     or p_payload -> 'header' -> 'owner' ->> 'encryptionKid' <> owner_keys.encryption_kid
     or p_payload -> 'header' -> 'owner' -> 'signingPublicJwk' <> owner_keys.signing_public_jwk
     or p_payload -> 'header' -> 'owner' -> 'encryptionPublicJwk' <> owner_keys.encryption_public_jwk
     or p_payload -> 'header' -> 'borrower' ->> 'signingKid' <> borrower_keys.signing_kid
     or p_payload -> 'header' -> 'borrower' ->> 'encryptionKid' <> borrower_keys.encryption_kid
     or p_payload -> 'header' -> 'borrower' -> 'signingPublicJwk' <> borrower_keys.signing_public_jwk
     or p_payload -> 'header' -> 'borrower' -> 'encryptionPublicJwk' <> borrower_keys.encryption_public_jwk then
    raise exception using errcode = 'P0001', message = 'key_snapshot_mismatch';
  end if;

  update public.auth_challenges set consumed_at = now() where id = p_challenge_id;
  insert into public.agreements (id, owner_id, borrower_id, state, replaces_agreement_id)
    values (p_agreement_id, p_user_id, p_borrower_id, 'awaiting_borrower', (p_payload -> 'header' ->> 'replacesAgreementId')::uuid);
  insert into public.agreement_versions (agreement_id, version, canonical_payload, payload_hash, header, encryption)
    values (p_agreement_id, 1, p_canonical_payload, p_payload_hash, p_payload -> 'header', p_payload -> 'encryption');
  insert into public.signatures (agreement_id, version, role, user_id, signing_kid, signature)
    values (p_agreement_id, 1, 'owner', p_user_id, p_signing_kid, decode(p_owner_signature_hex, 'hex'));
  insert into public.invitations (agreement_id, target_user_id, token_hash, expires_at)
    values (p_agreement_id, p_borrower_id, decode(p_token_hash_hex, 'hex'), p_invitation_expires_at);
  insert into public.audit_events (agreement_id, actor_user_id, event_type, payload_hash)
    values (p_agreement_id, p_user_id, 'frozen_owner_signed', p_payload_hash);
  return p_agreement_id;
end;
$$;

revoke all on function public.freeze_agreement_from_challenge(
  uuid, uuid, text, text, text, uuid, uuid, jsonb, text, text, text, timestamptz, text
) from public, anon, authenticated;
grant execute on function public.freeze_agreement_from_challenge(
  uuid, uuid, text, text, text, uuid, uuid, jsonb, text, text, text, timestamptz, text
) to service_role;

create function public.sign_agreement_from_challenge(
  p_challenge_id uuid,
  p_user_id uuid,
  p_session_binding text,
  p_request_hash text,
  p_signing_kid text,
  p_agreement_id uuid,
  p_payload_hash text,
  p_signature_hex text
)
returns public.agreement_state
language plpgsql
security definer
set search_path = ''
as $$
declare
  challenge public.auth_challenges%rowtype;
  agreement public.agreements%rowtype;
  version_row public.agreement_versions%rowtype;
  borrower_keys public.key_sets%rowtype;
begin
  select * into challenge from public.auth_challenges
    where id = p_challenge_id for update;
  if not found or challenge.consumed_at is not null or challenge.expires_at <= now()
     or challenge.user_id <> p_user_id or challenge.session_binding <> p_session_binding
     or challenge.action <> 'sign_agreement' or challenge.request_hash <> p_request_hash
     or challenge.signing_kid <> p_signing_kid
     or challenge.challenge_message ->> 'requestHash' <> p_request_hash then
    raise exception using errcode = 'P0001', message = 'challenge_invalid_or_consumed';
  end if;

  select * into agreement from public.agreements where id = p_agreement_id for update;
  select * into version_row from public.agreement_versions where agreement_id = p_agreement_id and version = 1;
  select * into borrower_keys from public.key_sets where user_id = p_user_id and revoked_at is null for share;
  if agreement.id is null or agreement.borrower_id <> p_user_id or agreement.state <> 'awaiting_borrower'
     or version_row.agreement_id is null or version_row.payload_hash <> p_payload_hash
     or borrower_keys.id is null or borrower_keys.signing_kid <> p_signing_kid
     or version_row.header -> 'borrower' ->> 'signingKid' <> p_signing_kid
     or p_signature_hex !~ '^[0-9a-f]{128}$' then
    raise exception using errcode = 'P0001', message = 'agreement_state_or_signer_invalid';
  end if;

  update public.auth_challenges set consumed_at = now() where id = p_challenge_id;
  insert into public.signatures (agreement_id, version, role, user_id, signing_kid, signature)
    values (p_agreement_id, 1, 'borrower', p_user_id, p_signing_kid, decode(p_signature_hex, 'hex'));
  update public.agreements set state = 'completed', updated_at = now() where id = p_agreement_id;
  insert into public.audit_events (agreement_id, actor_user_id, event_type, payload_hash)
    values (p_agreement_id, p_user_id, 'borrower_signed_completed', p_payload_hash);
  return 'completed'::public.agreement_state;
end;
$$;

revoke all on function public.sign_agreement_from_challenge(
  uuid, uuid, text, text, text, uuid, text, text
) from public, anon, authenticated;
grant execute on function public.sign_agreement_from_challenge(
  uuid, uuid, text, text, text, uuid, text, text
) to service_role;

create function public.consume_invitation(
  p_token_hash_hex text,
  p_user_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  invitation public.invitations%rowtype;
begin
  if p_token_hash_hex !~ '^[0-9a-f]{64}$' then
    raise exception using errcode = 'P0001', message = 'invitation_invalid';
  end if;
  select * into invitation from public.invitations
    where token_hash = decode(p_token_hash_hex, 'hex') and target_user_id = p_user_id
      and expires_at > now()
    for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'invitation_invalid';
  end if;
  if invitation.consumed_at is null then
    update public.invitations set consumed_at = now() where id = invitation.id;
  end if;
  return invitation.agreement_id;
end;
$$;

revoke all on function public.consume_invitation(text, uuid) from public, anon, authenticated;
grant execute on function public.consume_invitation(text, uuid) to service_role;
