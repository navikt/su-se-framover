import { ExpansionCard, VStack } from '@navikt/ds-react';
import type { ReactNode } from 'react';

const HistoriskInfotrygdBeregningskort = ({
    beskrivelse,
    children,
}: {
    beskrivelse: ReactNode;
    children: ReactNode;
}) => (
    <ExpansionCard aria-label="Beregning" defaultOpen>
        <ExpansionCard.Header>
            <ExpansionCard.Title as="h2">Beregning</ExpansionCard.Title>
            <ExpansionCard.Description>{beskrivelse}</ExpansionCard.Description>
        </ExpansionCard.Header>
        <ExpansionCard.Content>
            <VStack gap="4">{children}</VStack>
        </ExpansionCard.Content>
    </ExpansionCard>
);

export default HistoriskInfotrygdBeregningskort;
