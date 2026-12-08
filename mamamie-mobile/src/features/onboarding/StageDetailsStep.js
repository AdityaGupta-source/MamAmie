// The setup step that differs by stage: trying to conceive, the birth, or what would help after a loss.
// (Pregnancy uses the History step instead.)
import React from 'react';
import { View } from 'react-native';
import { ChipGroup, FieldLabel } from '../../components/forms';
import { TRYING_DURATIONS, DELIVERY_TYPES, FEEDING_METHODS, SUPPORT_NEEDS, toggleChip } from '../../models/onboarding';
import { ageFromDob } from '../../services/pregnancyDating';
import { StepIntro, SectionCard, InfoPill } from './StepLayout';

const YES_NO = [
  { key: 'yes', title: 'Yes' },
  { key: 'no', title: 'Not yet' },
];

function PlanningDetails({ draft, set }) {
  const age = ageFromDob(draft.dateOfBirth);
  const longTrying = draft.tryingDuration === 'over12' || (draft.tryingDuration === '6to12' && age != null && age >= 35);
  return (
    <View style={{ gap: 20 }}>
      <StepIntro eyebrow="PLANNING" title="Where are you in planning?" body="Helps us suggest the right next steps. Skip anything you’d rather not share." />
      <SectionCard>
        <View>
          <FieldLabel>Have you started trying to conceive?</FieldLabel>
          <ChipGroup single options={TRYING_DURATIONS} value={draft.tryingDuration} onToggle={(k) => set({ tryingDuration: k })} />
        </View>
        <View>
          <FieldLabel>Are you taking folic acid?</FieldLabel>
          <ChipGroup single options={YES_NO} value={draft.takingFolicAcid === true ? 'yes' : draft.takingFolicAcid === false ? 'no' : null} onToggle={(k) => set({ takingFolicAcid: k === 'yes' })} />
        </View>
      </SectionCard>
      {draft.takingFolicAcid === false && (
        <InfoPill icon="medication" tone="primary" text="400 mcg folic acid daily, started at least a month before conceiving, helps protect a baby’s spine and brain. Ask your doctor or chemist." />
      )}
      {longTrying && (
        <InfoPill icon="medical-services" tone="tertiary" text="It may help to see a doctor for a fertility check. That’s common and nothing to worry about." />
      )}
    </View>
  );
}

function BirthDetails({ draft, set }) {
  return (
    <View style={{ gap: 20 }}>
      <StepIntro eyebrow="YOUR BIRTH" title="A little about the birth" body="So recovery tips and exercise suit you. Skip anything you’d rather not share." />
      <SectionCard>
        <View>
          <FieldLabel>How was your baby born?</FieldLabel>
          <ChipGroup single options={DELIVERY_TYPES} value={draft.deliveryType} onToggle={(k) => set({ deliveryType: k })} />
        </View>
        <View>
          <FieldLabel>How are you feeding your baby?</FieldLabel>
          <ChipGroup single options={FEEDING_METHODS} value={draft.feedingMethod} onToggle={(k) => set({ feedingMethod: k })} />
        </View>
      </SectionCard>
      {draft.deliveryType === 'cSection' && (
        <InfoPill icon="healing" tone="tertiary" text="After a caesarean, avoid lifting anything heavier than your baby and skip strenuous exercise for about 6–8 weeks." />
      )}
    </View>
  );
}

function LossSupportStep({ draft, set }) {
  return (
    <View style={{ gap: 20 }}>
      <StepIntro eyebrow="SUPPORT" title="What would help right now?" body="Choose as many as you like, or none. You can change this anytime." />
      <SectionCard>
        <ChipGroup options={SUPPORT_NEEDS} value={draft.supportNeeds} onToggle={(k) => set({ supportNeeds: toggleChip(draft.supportNeeds, k) })} />
      </SectionCard>
      <InfoPill icon="favorite-border" tone="tertiary" text="We’ll keep things simple and quiet. There is no right way to feel, and no rush." />
    </View>
  );
}

export default function StageDetailsStep(props) {
  if (props.draft.stage === 'planning') return <PlanningDetails {...props} />;
  if (props.draft.stage === 'postpartum') return <BirthDetails {...props} />;
  if (props.draft.stage === 'loss') return <LossSupportStep {...props} />;
  return null;
}
