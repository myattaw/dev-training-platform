import type { CertificationSource } from '@pracstack/content-model';
import { awsClfC02 } from './aws-clf-c02';
import { awsDvaC03 } from './aws-dva-c03';
import { awsSaaC03 } from './aws-saa-c03';
import { awsSoaC03 } from './aws-soa-c03';
import { azureAz204 } from './azure-az-204';
import { azureAz900 } from './azure-az-900';
import { hashicorpTerraformAssociate } from './hashicorp-terraform-associate';
import { k8sCka } from './k8s-cka';
import { k8sCkad } from './k8s-ckad';

/**
 * Certification paths, in catalog order. Each lists the exam's official
 * objectives and the skills that teach them; coverage is computed by the
 * build, and only fully covered, active exams may be `available`.
 */
export const CERTIFICATIONS: readonly CertificationSource[] = [
  awsClfC02,
  awsDvaC03,
  awsSaaC03,
  awsSoaC03,
  azureAz900,
  hashicorpTerraformAssociate,
  k8sCka,
  k8sCkad,
  azureAz204,
];
