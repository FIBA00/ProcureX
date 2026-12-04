export type VendorSubmissionResponse = {
	id: string;
	name: string;
	email: string;
	role: 'supplier' | 'procurement_officer' | 'admin';
	label: 'vendor' | 'officer';
	vendorType: "INDIVIDUAL" | "COMPANY";
	legalCompanyName: string | null;
	fullName: string | null;
	taxIdentificationNumber: string | null;
	phoneNumber: string | null;
	status: "pending" | "approved" | "rejected";
	submittedAt: string;
	userId: string;
};

export enum VendorType {
	INDIVIDUAL = "INDIVIDUAL",
	COMPANY = "COMPANY",
}
