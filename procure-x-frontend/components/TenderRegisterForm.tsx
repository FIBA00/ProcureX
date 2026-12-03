import { BidSubmissionVault } from "@/components/BidSubmissionVault";

interface TenderRegisterFormProps {
	tenderId: string;
}

export function TenderRegisterForm({
	tenderId,
}: TenderRegisterFormProps) {
	return <BidSubmissionVault tenderId={tenderId} />;
}
