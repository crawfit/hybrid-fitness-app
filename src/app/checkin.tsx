import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button, Card, Field, Icon, Loading, Row, Screen, Section, Txt } from '@/components/ui';
import { CHECKIN_QUESTIONS } from '@/data/mock/catalog';
import { formatDay, today } from '@/lib/dates';
import { uid as makeId } from '@/lib/format';
import { mutate, useQuery, useUserId } from '@/state';
import { colors, radius, spacing } from '@/theme';

const POSES = ['Front', 'Side', 'Back'];

export default function CheckInScreen() {
  const uid = useUserId();
  const { data: past } = useQuery((r) => r.listCheckIns(uid), [uid]);
  const [weight, setWeight] = useState('');
  const [photos, setPhotos] = useState<boolean[]>([false, false, false]);
  const [answers, setAnswers] = useState<string[]>(CHECKIN_QUESTIONS.map(() => ''));
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState('');

  if (!past) return <Loading />;
  const submittedToday = past.some((c) => c.date === today());

  const submit = async () => {
    const w = parseFloat(weight.replace(',', '.'));
    if (!(w > 20 && w < 300)) return setErr('Enter your morning weight in kg.');
    await mutate((r) =>
      r.submitCheckIn({
        id: makeId('ci'),
        clientId: uid,
        date: today(),
        weightKg: Math.round(w * 10) / 10,
        photoCount: photos.filter(Boolean).length,
        answers: CHECKIN_QUESTIONS.map((q, i) => ({ question: q, answer: answers[i] })),
      }),
    );
    setSent(true);
  };

  return (
    <Screen stackTitle="Weekly check-in">
      {sent || submittedToday ? (
        <Card accent style={{ alignItems: 'center' }}>
          <Icon name="checkmark-circle" size={44} color={colors.green} />
          <Txt v="h2">Check-in sent to AJ</Txt>
          <Txt v="small" style={{ textAlign: 'center' }}>You'll get a reply in your notifications, usually within 24h.</Txt>
        </Card>
      ) : (
        <>
          <Field label="Morning weight (kg)" value={weight} onChangeText={setWeight} keyboardType="decimal-pad" placeholder="e.g. 84.6" />
          <Section title="Progress photos">
            <Row gap={spacing.sm}>
              {POSES.map((p, i) => (
                <Pressable key={p} onPress={() => setPhotos((ph) => ph.map((v, j) => (j === i ? !v : v)))} style={[styles.photo, photos[i] && styles.photoOn]}>
                  <Icon name={photos[i] ? 'checkmark-circle' : 'camera'} size={28} color={photos[i] ? colors.green : colors.textMuted} />
                  <Txt v="label">{p}</Txt>
                </Pressable>
              ))}
            </Row>
            <Txt v="small">Photo upload is a placeholder for now (Supabase Storage + expo-image-picker next). Tap to mark as taken.</Txt>
          </Section>
          <Section title="Questions">
            {CHECKIN_QUESTIONS.map((q, i) => (
              <Field key={q} label={q} value={answers[i]} onChangeText={(t) => setAnswers((a) => a.map((v, j) => (j === i ? t : v)))} multiline />
            ))}
          </Section>
          {err ? <Txt v="small" color={colors.redBright}>{err}</Txt> : null}
          <Button label="Submit check-in" icon="send" onPress={submit} />
        </>
      )}

      <Section title="Previous check-ins">
        {past.slice(0, 6).map((c) => (
          <Card key={c.id}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Txt v="h3">{formatDay(c.date)}</Txt>
              <Txt v="h3" color={colors.red}>{c.weightKg} kg</Txt>
            </Row>
            <Txt v="small">{c.photoCount} photos · energy {c.answers[0]?.answer || '–'}/10</Txt>
            {c.coachReply ? (
              <View style={styles.reply}>
                <Txt v="label" color={colors.red}>AJ replied</Txt>
                <Txt v="body">{c.coachReply}</Txt>
              </View>
            ) : (
              <Txt v="small">Awaiting coach reply</Txt>
            )}
          </Card>
        ))}
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  photo: { flex: 1, aspectRatio: 0.75, borderRadius: radius.md, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.border, alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.surface },
  photoOn: { borderColor: colors.green, borderStyle: 'solid' },
  reply: { borderLeftWidth: 3, borderLeftColor: colors.red, paddingLeft: spacing.sm, gap: 2 },
});
