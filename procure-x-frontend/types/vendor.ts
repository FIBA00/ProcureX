export type VendorSubmissionResponse = {
	id: string;
	vendorType: VendorType;
	legalCompanyName: string | null;
	fullName: string | null;
	taxIdentificationNumber: string | null;
	email: string;
	phoneNumber: string | null;
	status: "pending" | "approved" | "rejected";
	submittedAt: string;
	userId: string;
};

export enum VendorType {
	INDIVIDUAL = 'INDIVIDUAL',
	COMPANY = 'COMPANY',
}

