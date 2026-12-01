import 'dotenv/config';
import { ExpenseCategoryScope, Prisma, Role } from '@prisma/client';
import { prisma } from '../src/db';
import { hashPassword } from '../src/lib/password';
import { encryptPassport, passportHmac } from '../src/lib/passport';

type Tx = Prisma.TransactionClient;

const DEMO_ISO2 = ['NP', 'MY'] as const;

async function ensureCategory(tx: Tx, name: string, parentCategoryId: number | null, scope: ExpenseCategoryScope) {
  const existing = await tx.expenseCategory.findFirst({ where: { name, parentCategoryId } });
  if (existing) return existing;
  return tx.expenseCategory.create({ data: { name, parentCategoryId, scope, active: true } });
}

async function ensureStoredFile(tx: Tx, storageKey: string, originalFileName: string, uploadedById: number) {
  const existing = await tx.storedFile.findUnique({ where: { storageKey } });
  if (existing) return existing;
  return tx.storedFile.create({
    data: {
      storageKey,
      originalFileName,
      mimeType: 'application/pdf',
      fileSize: BigInt(1024),
      uploadedById,
    },
  });
}

async function ensureAgency(tx: Tx, countryId: number, name: string) {
  const existing = await tx.overseasAgency.findFirst({ where: { countryId, name } });
  if (existing) return existing;
  return tx.overseasAgency.create({ data: { countryId, name, status: 'ACTIVE' } });
}

async function ensureCompany(tx: Tx, countryId: number, name: string) {
  const existing = await tx.company.findFirst({ where: { countryId, name } });
  if (existing) return existing;
  return tx.company.create({ data: { countryId, name, status: 'ACTIVE' } });
}

async function ensureLink(tx: Tx, agencyId: number, companyId: number, startedAt: Date) {
  const existing = await tx.agencyCompanyLink.findFirst({ where: { agencyId, companyId, startedAt } });
  if (existing) return existing;
  return tx.agencyCompanyLink.create({
    data: { agencyId, companyId, startedAt, status: 'ACTIVE', notes: 'DEMO link' },
  });
}

async function ensureJobPosting(tx: Tx, demandId: number, jobTitleId: number, destinationCountryId: number) {
  const existing = await tx.jobPosting.findFirst({ where: { demandId, jobTitleId } });
  if (existing) return existing;
  return tx.jobPosting.create({
    data: {
      demandId,
      jobTitleId,
      destinationCountryId,
      vacancies: 10,
      salaryAmount: 85000,
      salaryCurrency: 'NPR',
      requirements: 'DEMO requirements',
      status: 'ACTIVE',
    },
  });
}

async function ensurePriceVersion(tx: Tx, jobPostingId: number, effectiveFrom: Date) {
  const existing = await tx.jobPriceVersion.findFirst({ where: { jobPostingId, effectiveFrom } });
  if (existing) return existing;
  return tx.jobPriceVersion.create({
    data: {
      jobPostingId,
      standardAmount: 100000,
      currency: 'NPR',
      effectiveFrom,
      notes: 'DEMO price',
    },
  });
}

async function ensureReferralPartner(tx: Tx, name: string) {
  const existing = await tx.referralPartner.findFirst({ where: { name } });
  if (existing) return existing;
  return tx.referralPartner.create({ data: { name, status: 'ACTIVE' } });
}

async function ensureCeo(tx: Tx) {
  const existing = await tx.user.findFirst({ where: { role: Role.CEO }, select: { id: true } });
  if (existing) return existing;

  const email = process.env.CEO_EMAIL?.trim().toLowerCase();
  const name = process.env.CEO_NAME?.trim();
  const password = process.env.CEO_PASSWORD;
  if (!email || !name || !password) {
    throw new Error('Set CEO_EMAIL, CEO_NAME and CEO_PASSWORD before seeding a new database.');
  }
  if (!/^\S+@\S+\.\S+$/.test(email)) {
    throw new Error('CEO_EMAIL must be a valid email address.');
  }
  if (name.length < 2) {
    throw new Error('CEO_NAME must be at least 2 characters.');
  }
  if (password.length < 8) {
    throw new Error('CEO_PASSWORD must be at least 8 characters.');
  }

  return tx.user.create({
    data: {
      email,
      fullName: name,
      passwordHash: await hashPassword(password),
      role: Role.CEO,
      status: 'ACTIVE',
    },
    select: { id: true },
  });
}

async function main() {
  await prisma.$transaction(async (tx) => {
    const ceo = await ensureCeo(tx);

    const office = await ensureCategory(tx, 'Office and utilities', null, ExpenseCategoryScope.COMPANY);
    await ensureCategory(tx, 'Rent', office.id, ExpenseCategoryScope.COMPANY);
    await ensureCategory(tx, 'Electricity', office.id, ExpenseCategoryScope.COMPANY);
    await ensureCategory(tx, 'Internet', office.id, ExpenseCategoryScope.COMPANY);
    const applicant = await ensureCategory(tx, 'Applicant processing', null, ExpenseCategoryScope.BOTH);
    await ensureCategory(tx, 'Medical', applicant.id, ExpenseCategoryScope.BOTH);
    await ensureCategory(tx, 'Document processing', applicant.id, ExpenseCategoryScope.BOTH);
    const transport = await ensureCategory(tx, 'Transport', null, ExpenseCategoryScope.BOTH);
    await ensureCategory(tx, 'Bus fare', transport.id, ExpenseCategoryScope.BOTH);
    const misc = await ensureCategory(tx, 'Miscellaneous', null, ExpenseCategoryScope.COMPANY);

    const nepal = await tx.country.upsert({
      where: { iso2: DEMO_ISO2[0] },
      update: { name: 'Nepal', iso3: 'NPL', active: true },
      create: { name: 'Nepal', iso2: 'NP', iso3: 'NPL', active: true },
    });
    const malaysia = await tx.country.upsert({
      where: { iso2: DEMO_ISO2[1] },
      update: { name: 'Malaysia', iso3: 'MYS', active: true },
      create: { name: 'Malaysia', iso2: 'MY', iso3: 'MYS', active: true },
    });

    const agency = await ensureAgency(tx, nepal.id, 'DEMO Overseas Agency');
    const company = await ensureCompany(tx, malaysia.id, 'DEMO Employer');
    const link = await ensureLink(tx, agency.id, company.id, new Date('2026-01-01'));

    const demand = await tx.demand.upsert({
      where: { demandReference: 'DEMO-DEMAND-001' },
      update: { status: 'ACTIVE', receivedAt: new Date('2026-01-05') },
      create: {
        agencyCompanyLinkId: link.id,
        demandReference: 'DEMO-DEMAND-001',
        externalReference: 'DEMO-EXT-001',
        receivedAt: new Date('2026-01-05'),
        status: 'ACTIVE',
      },
    });

    const jobTitle = await tx.jobTitle.upsert({
      where: { name: 'DEMO Cook' },
      update: { active: true },
      create: { name: 'DEMO Cook', active: true },
    });
    const posting = await ensureJobPosting(tx, demand.id, jobTitle.id, malaysia.id);
    const priceVersion = await ensurePriceVersion(tx, posting.id, new Date('2026-01-10'));

    const existingComponent = await tx.priceComponent.findFirst({
      where: { jobPriceVersionId: priceVersion.id, name: 'Processing fee' },
    });
    if (!existingComponent) {
      await tx.priceComponent.create({
        data: { jobPriceVersionId: priceVersion.id, name: 'Processing fee', amount: 5000 },
      });
    }

    const candidate = await tx.candidate.upsert({
      where: { candidateCode: 'DEMO-C-001' },
      update: { firstName: 'Demo', lastName: 'Candidate', status: 'ACTIVE' },
      create: {
        candidateCode: 'DEMO-C-001',
        firstName: 'Demo',
        lastName: 'Candidate',
        phone: '9800000001',
        status: 'ACTIVE',
      },
    });
    const partner = await ensureReferralPartner(tx, 'DEMO Referral Partner');

    const passportFile = await ensureStoredFile(tx, 'demo/passport-001.pdf', 'passport.pdf', ceo.id);
    // ponytail: one idempotent lookup covers the legacy placeholder hash and its real HMAC replacement
    const demoPassportNumber = 'AB1234567';
    const passportLookupHash = passportHmac(demoPassportNumber, DEMO_ISO2[0]);
    const passportData = {
      candidateId: candidate.id,
      storedFileId: passportFile.id,
      passportNumberCipher: encryptPassport(demoPassportNumber),
      passportLookupHash,
      issueDate: new Date('2022-01-01'),
      expiryDate: new Date('2032-01-01'),
      isCurrent: true,
    };
    const existingPassport = await tx.candidatePassport.findFirst({ where: { passportLookupHash: { in: ['DEMO-PASSPORT-LOOKUP-001', passportLookupHash] } } });
    const passport = existingPassport
      ? await tx.candidatePassport.update({ where: { id: existingPassport.id }, data: passportData })
      : await tx.candidatePassport.create({ data: passportData });

    const applicationCode = 'DEMO-APP-001';
    let application = await tx.application.findUnique({ where: { applicationCode } });
    if (!application) {
      application = await tx.application.create({
        data: {
          candidateId: candidate.id,
          referralPartnerId: partner.id,
          usedPassportId: passport.id,
          priceVersionId: priceVersion.id,
          applicationCode,
          sourceType: 'REFERRED',
          status: 'ACTIVE',
          agreedBaseAmount: 100000,
          agreedTotalSnapshot: 100000,
          currency: 'NPR',
        },
      });
    }

    const preference = await tx.applicationJobPreference.upsert({
      where: { applicationId_jobPostingId: { applicationId: application.id, jobPostingId: posting.id } },
      update: { preferenceOrder: 1, outcome: 'SELECTED' },
      create: { applicationId: application.id, jobPostingId: posting.id, preferenceOrder: 1, outcome: 'SELECTED' },
    });
    if (application.selectedJobPostingId !== posting.id) {
      application = await tx.application.update({
        where: { id: application.id },
        data: { selectedJobPostingId: preference.jobPostingId },
      });
    }

    const template = await tx.paymentPlanTemplate.findFirst({
      where: { name: 'DEMO Standard 3-stage plan', status: 'ACTIVE' },
    });
    const planTemplate = template ?? (await tx.paymentPlanTemplate.create({
      data: {
        name: 'DEMO Standard 3-stage plan',
        minTotalAmount: 0,
        maxTotalAmount: 1000000,
        currency: 'NPR',
        status: 'ACTIVE',
      },
    }));

    const stageCount = await tx.paymentPlanStage.count({ where: { paymentPlanTemplateId: planTemplate.id } });
    if (stageCount === 0) {
      await tx.paymentPlanStage.createMany({
        data: [
          { paymentPlanTemplateId: planTemplate.id, sequenceNumber: 1, milestoneName: 'Offer letter', triggerEvent: 'OFFER_LETTER_RECEIVED', percentage: 15 },
          { paymentPlanTemplateId: planTemplate.id, sequenceNumber: 2, milestoneName: 'Work permit', triggerEvent: 'WORK_PERMIT_RECEIVED', percentage: 35 },
          { paymentPlanTemplateId: planTemplate.id, sequenceNumber: 3, milestoneName: 'Flight', triggerEvent: 'FLIGHT', percentage: 50 },
        ],
      });
    }

    let plan = await tx.applicationPaymentPlan.findUnique({ where: { applicationId: application.id } });
    if (!plan) {
      plan = await tx.applicationPaymentPlan.create({
        data: {
          applicationId: application.id,
          paymentPlanTemplateId: planTemplate.id,
          agreedAmountSnapshot: 100000,
          currency: 'NPR',
        },
      });
    }

    const installmentCount = await tx.applicationInstallment.count({ where: { applicationPaymentPlanId: plan.id } });
    if (installmentCount === 0) {
      await tx.applicationInstallment.createMany({
        data: [
          { applicationPaymentPlanId: plan.id, sequenceNumber: 1, milestoneNameSnapshot: 'Offer letter', triggerEventSnapshot: 'OFFER_LETTER_RECEIVED', percentageSnapshot: 15, amountDue: 15000 },
          { applicationPaymentPlanId: plan.id, sequenceNumber: 2, milestoneNameSnapshot: 'Work permit', triggerEventSnapshot: 'WORK_PERMIT_RECEIVED', percentageSnapshot: 35, amountDue: 35000 },
          { applicationPaymentPlanId: plan.id, sequenceNumber: 3, milestoneNameSnapshot: 'Flight', triggerEventSnapshot: 'FLIGHT', percentageSnapshot: 50, amountDue: 50000 },
        ],
      });
    }

    const firstInstallment = await tx.applicationInstallment.findUniqueOrThrow({
      where: { applicationPaymentPlanId_sequenceNumber: { applicationPaymentPlanId: plan.id, sequenceNumber: 1 } },
    });

    const receiptReference = 'DEMO-RECEIPT-001';
    let receipt = await tx.candidatePayment.findFirst({
      where: { applicationId: application.id, transactionReference: receiptReference },
    });
    if (!receipt) {
      receipt = await tx.candidatePayment.create({
        data: {
          applicationId: application.id,
          amountReceived: 15000,
          currency: 'NPR',
          paymentMethod: 'CASH',
          transactionReference: receiptReference,
          receivedById: ceo.id,
        },
      });
    }
    const receiptAllocation = await tx.paymentAllocation.findFirst({
      where: { candidatePaymentId: receipt.id, installmentId: firstInstallment.id },
    });
    if (!receiptAllocation) {
      await tx.paymentAllocation.create({
        data: { candidatePaymentId: receipt.id, installmentId: firstInstallment.id, amount: 15000 },
      });
    }

    const receiptFile = await ensureStoredFile(tx, 'demo/receipt-001.pdf', 'receipt.pdf', ceo.id);
    const applicationExpense = await tx.companyExpense.findFirst({
      where: { applicationId: application.id, description: 'DEMO medical processing' },
    });
    const medicalCategory = await ensureCategory(tx, 'Medical', applicant.id, ExpenseCategoryScope.BOTH);
    const finalApplicationExpense = applicationExpense ?? (await tx.companyExpense.create({
      data: {
        applicationId: application.id,
        expenseCategoryId: medicalCategory.id,
        description: 'DEMO medical processing',
        payee: 'DEMO Clinic',
        amount: 2500,
        currency: 'NPR',
        expenseDate: new Date('2026-02-01'),
        paymentStatus: 'PAID',
        paidAt: new Date('2026-02-01'),
        paymentMethod: 'CASH',
        receiptFileId: receiptFile.id,
        recordedById: ceo.id,
      },
    }));

    const generalExpense = await tx.companyExpense.findFirst({
      where: { applicationId: null, description: 'DEMO office rent' },
    });
    if (!generalExpense) {
      const rentCategory = await ensureCategory(tx, 'Rent', office.id, ExpenseCategoryScope.COMPANY);
      await tx.companyExpense.create({
        data: {
          expenseCategoryId: rentCategory.id,
          description: 'DEMO office rent',
          payee: 'DEMO Landlord',
          amount: 12000,
          currency: 'NPR',
          expenseDate: new Date('2026-02-01'),
          expenseFrequency: 'MONTHLY',
          paymentStatus: 'PAID',
          paidAt: new Date('2026-02-01'),
          paymentMethod: 'BANK',
          recordedById: ceo.id,
        },
      });
    }

    const charge = await tx.applicationAdditionalCharge.findFirst({
      where: { applicationId: application.id, description: 'DEMO candidate medical charge' },
    });
    const finalCharge = charge ?? (await tx.applicationAdditionalCharge.create({
      data: {
        applicationId: application.id,
        companyExpenseId: finalApplicationExpense.id,
        description: 'DEMO candidate medical charge',
        amount: 3000,
        currency: 'NPR',
        status: 'PAID',
      },
    }));

    const chargeReference = 'DEMO-RECEIPT-002';
    let chargeReceipt = await tx.candidatePayment.findFirst({
      where: { applicationId: application.id, transactionReference: chargeReference },
    });
    if (!chargeReceipt) {
      chargeReceipt = await tx.candidatePayment.create({
        data: {
          applicationId: application.id,
          amountReceived: 3000,
          currency: 'NPR',
          paymentMethod: 'CASH',
          transactionReference: chargeReference,
          receivedById: ceo.id,
        },
      });
    }
    const chargeAllocation = await tx.paymentAllocation.findFirst({
      where: { candidatePaymentId: chargeReceipt.id, additionalChargeId: finalCharge.id },
    });
    if (!chargeAllocation) {
      await tx.paymentAllocation.create({
        data: { candidatePaymentId: chargeReceipt.id, additionalChargeId: finalCharge.id, amount: 3000 },
      });
    }

    const deployment = await tx.applicationDeployment.findUnique({ where: { applicationId: application.id } });
    if (!deployment) {
      await tx.applicationDeployment.create({
        data: {
          applicationId: application.id,
          status: 'SENT_TO_EMPLOYER',
          sentToCompanyAt: new Date('2026-02-10T10:00:00Z'),
          sentTo: 'DEMO Employer',
          updatedById: ceo.id,
        },
      });
    }

    const seedEvent = await tx.applicationTimelineEvent.findFirst({
      where: { applicationId: application.id, eventType: 'DEMO_SEED' },
    });
    if (!seedEvent) {
      await tx.applicationTimelineEvent.create({
        data: {
          applicationId: application.id,
          performedById: ceo.id,
          eventType: 'DEMO_SEED',
          title: 'DEMO data ready',
        },
      });
    }

    const settlement = await tx.applicationSettlement.findUnique({ where: { applicationId: application.id } });
    const finalSettlement = settlement ?? (await tx.applicationSettlement.create({
      data: {
        applicationId: application.id,
        reason: 'DEMO stopped application',
        totalReceivedSnapshot: 18000,
        totalDeductions: 3000,
        refundDue: 15000,
        currency: 'NPR',
        status: 'DRAFT',
        recordedById: ceo.id,
      },
    }));

    const refund = await tx.refundPayment.findFirst({
      where: { settlementId: finalSettlement.id, transactionReference: 'DEMO-REFUND-001' },
    });
    if (!refund) {
      await tx.refundPayment.create({
        data: {
          settlementId: finalSettlement.id,
          amountRefunded: 2000,
          currency: 'NPR',
          paymentMethod: 'BANK',
          transactionReference: 'DEMO-REFUND-001',
          paidById: ceo.id,
        },
      });
    }

    const commission = await tx.partnerCommission.findUnique({ where: { applicationId: application.id } });
    const finalCommission = commission ?? (await tx.partnerCommission.create({
      data: {
        applicationId: application.id,
        referralPartnerId: partner.id,
        agreedAmount: 5000,
        currency: 'NPR',
        status: 'PENDING',
        notes: 'DEMO commission',
      },
    }));

    const commissionPayment = await tx.commissionPayment.findFirst({
      where: { commissionId: finalCommission.id, transactionReference: 'DEMO-COMMISSION-001' },
    });
    if (!commissionPayment) {
      await tx.commissionPayment.create({
        data: {
          commissionId: finalCommission.id,
          amountPaid: 2000,
          currency: 'NPR',
          paymentMethod: 'CASH',
          transactionReference: 'DEMO-COMMISSION-001',
          paidById: ceo.id,
        },
      });
    }
  });

  console.log('DEMO seed complete. Replace all DEMO records before business use.');
}

main().finally(() => prisma.$disconnect());
