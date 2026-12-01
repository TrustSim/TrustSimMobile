import { useLocalSearchParams } from 'expo-router';
import { DisputeCreateScreen } from '../../components/disputes/DisputeScreens';
export default function Page() { const { tradeId } = useLocalSearchParams<{ tradeId: string }>(); return <DisputeCreateScreen tradeId={tradeId} />; }
