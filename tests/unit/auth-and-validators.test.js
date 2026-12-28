import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  generateOpaqueToken,
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
} from '../../src/utils/generateToken.js';
import { ApiError } from '../../src/utils/ApiError.js';
import { mentorRegisterSchema } from '../../src/modules/auth/auth.validation.js';
import { initiateTransferSchema } from '../../src/modules/transfers/transfer.validation.js';
import { evaluateSubmissionSchema } from '../../src/modules/evaluations/evaluation.validation.js';

describe('Token & Crypto Utilities', () => {
  it('signs and verifies access tokens with jti', () => {
    const token = signAccessToken({ sub: '11111111-1111-4111-8111-111111111111', role: 'MENTOR' });
    const decoded = verifyAccessToken(token);
    assert.equal(decoded.sub, '11111111-1111-4111-8111-111111111111');
    assert.equal(decoded.role, 'MENTOR');
    assert.ok(decoded.jti);
  });

  it('signs and verifies refresh tokens', () => {
    const { jti, token } = signRefreshToken({
      sub: '22222222-2222-4222-8222-222222222222',
      role: 'ADMIN',
    });
    const decoded = verifyRefreshToken(token);
    assert.equal(decoded.jti, jti);
    assert.equal(decoded.role, 'ADMIN');
  });

  it('hashes opaque reset tokens deterministically without exposing raw token', () => {
    const raw = generateOpaqueToken(32);
    const h1 = hashToken(raw);
    const h2 = hashToken(raw);
    assert.equal(h1, h2);
    assert.notEqual(h1, raw);
    assert.equal(h1.length, 64);
  });
});

describe('Zod Request Validation Schemas', () => {
  it('rejects mentor registration with weak password or invalid phone', () => {
    const res = mentorRegisterSchema.safeParse({
      body: {
        fullName: 'Ananya Deshmukh',
        employeeId: 'EMP042',
        email: 'ananya@edvance.edu',
        phone: '12345',
        qualification: 'M.Tech',
        yearsOfExperience: 5,
        skills: ['React'],
        password: 'weak',
        confirmPassword: 'weak',
      },
    });
    assert.equal(res.success, false);
  });

  it('requires feedback when evaluation decision is NEEDS_REVISION', () => {
    const res = evaluateSubmissionSchema.safeParse({
      params: { submissionId: '33333333-3333-4333-8333-333333333333' },
      body: { decision: 'NEEDS_REVISION', feedback: '' },
    });
    assert.equal(res.success, false);
  });

  it('validates transfer initiation UUIDs and reason', () => {
    const res = initiateTransferSchema.safeParse({
      body: {
        sourceAssociationId: '33333333-3333-4333-8333-333333333333',
        toMentorId: '44444444-4444-4444-8444-444444444444',
        reason: 'Cohort specialization realignment',
      },
    });
    assert.equal(res.success, true);
  });

  it('constructs operational ApiError properly', () => {
    const err = new ApiError(403, 'Forbidden', [{ field: 'role' }]);
    assert.equal(err.statusCode, 403);
    assert.equal(err.isOperational, true);
    assert.equal(err.errors.length, 1);
  });
});
