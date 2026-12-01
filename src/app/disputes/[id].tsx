import { useLocalSearchParams } from 'expo-router';
import { DisputeDetailScreen } from '../../components/disputes/DisputeScreens';
export default function DisputePage() { const { id } = useLocalSearchParams<{ id: string }>(); return <DisputeDetailScreen id={id} />; }
