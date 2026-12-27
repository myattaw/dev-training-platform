import {
  CERTIFICATION_ATTEMPT_MODES,
  type CertificationAttemptMode,
  type CreateCertificationAttemptRequest,
  MAX_SELECTED_OPTIONS,
  type SaveExamAnswerRequest,
} from '@pracstack/api-contracts';
import { badRequest } from '../http';
import { parseUuid } from '../prep-validation';
import { parseId } from '../validation';

function asObject(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw badRequest('Request body must be a JSON object.');
  }
  return value as Record<string, unknown>;
}

export function parseCreateCertificationAttempt(body: unknown): CreateCertificationAttemptRequest {
  const o = asObject(body);
  const mode = o['mode'];
  if (!CERTIFICATION_ATTEMPT_MODES.includes(mode as CertificationAttemptMode)) {
    throw badRequest(`"mode" must be one of: ${CERTIFICATION_ATTEMPT_MODES.join(', ')}.`);
  }
  if (mode === 'domain' && o['domainId'] === undefined) {
    throw badRequest('"domainId" is required for a domain quiz.');
  }
  if (mode !== 'domain' && o['domainId'] !== undefined) {
    throw badRequest('"domainId" is only for a domain quiz.');
  }
  return {
    mode: mode as CertificationAttemptMode,
    ...(o['domainId'] !== undefined ? { domainId: parseId(o['domainId'], 'domainId') } : {}),
    clientRequestId: parseUuid(o['clientRequestId'], 'clientRequestId'),
  };
}

const OPTION_ID = /^[a-z0-9]{1,8}$/;

export function parseSaveExamAnswer(body: unknown): SaveExamAnswerRequest {
  const o = asObject(body);
  const selected = o['selected'];
  if (
    !Array.isArray(selected) ||
    selected.length > MAX_SELECTED_OPTIONS ||
    selected.some((id) => typeof id !== 'string' || !OPTION_ID.test(id))
  ) {
    throw badRequest(`"selected" must be a list of at most ${MAX_SELECTED_OPTIONS} option ids.`);
  }
  if (new Set(selected).size !== selected.length) {
    throw badRequest('"selected" must not repeat an option.');
  }
  if (typeof o['flagged'] !== 'boolean') throw badRequest('"flagged" must be true or false.');
  return {
    questionId: parseId(o['questionId'], 'questionId'),
    selected: selected as string[],
    flagged: o['flagged'],
  };
}
