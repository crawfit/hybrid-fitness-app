import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { gymPhotoFor } from '@/components/covers';
import { HeroCover, Laurel, PillarCard, StreakCard, XpBar } from '@/components/game/GameBits';
import { Sheet } from '@/components/sheets';
import { Avatar, Icon, IconButton, ListGroup, ListRow, Loading, Screen, Txt } from '@/components/ui';
import { today } from '@/lib/dates';
import { SCORE_DAYS, TITLES, XP } from '@/lib/xp';
import { mutate, useQuery, useSession, useUserId } from '@/state';
import { colors, F, radius, spacing, type } from '@/theme';

/** Me (Aura-style profile): laurel + title, level, counters, streak and the 2 × 2 pillar scores. */
export default function Me() {
  const uid = useUserId();
  const { user } = useSession();
  const t = today();
  const [titles, setTitles] = useState(false);
  const { data: game } = useQuery((r) => r.getGameState(uid, t), [uid, t]);
  if (!game || !user) return <Loading />;
  const { summary, counts, profile } = game;
  const { level } = summary.total;

  return (
    <Screen
      title="Me"
      large
      hideAvatar
      right={<IconButton circle name="settings-outline" label="Settings" onPress={() => router.push('/settings')} />}
      contentStyle={{ gap: spacing.lg }}>
      <HeroCover source={gymPhotoFor('barbell')} height={374}>
        <View style={styles.hero}>
          <Laurel size={164}>
            <Avatar id={user.id} name={user.name} color={user.avatarColor} size={104} />
          </Laurel>
          <Pressable onPress={() => setTitles(true)} accessibilityRole="button" accessibilityLabel={`Title: ${summary.title.label}. Change title`} style={styles.titleBtn}>
            <Text style={[type.page, { color: colors.laurel }]}>{summary.title.label}</Text>
            <Icon name="chevron-down" size={18} color={colors.laurel} />
          </Pressable>
          <Text style={styles.name}>
            {user.name} · Lvl {level}
          </Text>
          <View style={{ alignSelf: 'stretch', marginTop: 'auto' }}>
            <XpBar level={summary.total} todayXp={summary.todayXp} />
          </View>
        </View>
      </HeroCover>

      <View style={styles.counters}>
        <Counter value={counts.runs} label="Runs" />
        <Counter value={counts.lifts} label="Lifts" />
        <Counter value={counts.daysLogged} label="Days logged" />
      </View>

      <View style={{ gap: spacing.sm }}>
        <StreakCard summary={summary} />
        <Txt v="small" style={{ paddingHorizontal: 2 }}>
          A day counts with one item from every pillar, or {XP.streakMinXp} xp.
        </Txt>
      </View>

      <View style={{ gap: spacing.sm }}>
        <View style={styles.grid}>
          {summary.pillars.map((p) => (
            <PillarCard key={p.pillar} stat={p} />
          ))}
        </View>
        <Txt v="small" style={{ paddingHorizontal: 2 }}>
          Scores are the share of each checklist you finished in the last {SCORE_DAYS} days.
        </Txt>
      </View>

      <ListGroup>
        <ListRow icon="trophy-outline" label="Team leaderboard" onPress={() => router.push('/ranks')} />
        <ListRow icon="stats-chart-outline" label="Progress" onPress={() => router.push('/progress')} />
      </ListGroup>

      <Sheet visible={titles} onClose={() => setTitles(false)} title="Titles" subtitle="Level up to unlock more">
        <ListGroup style={{ backgroundColor: colors.card }}>
          {TITLES.map((x) => {
            const locked = x.level > level;
            const on = x.id === summary.title.id;
            return (
              <Pressable
                key={x.id}
                disabled={locked}
                accessibilityRole="button"
                accessibilityState={{ selected: on, disabled: locked }}
                onPress={() => {
                  setTitles(false);
                  mutate((r) => r.saveGameProfile({ ...profile, titleId: x.id }));
                }}
                style={styles.titleRow}>
                <Text style={[type.pillar, { flex: 1 }, locked && { color: colors.textMuted }]}>{x.label}</Text>
                {on ? <Icon name="checkmark" size={20} color={colors.text} /> : locked ? <Txt v="small">Lvl {x.level}</Txt> : null}
                {locked ? <Icon name="lock-closed-outline" size={16} color={colors.textDim} /> : null}
              </Pressable>
            );
          })}
        </ListGroup>
      </Sheet>
    </Screen>
  );
}

function Counter({ value, label }: { value: number; label: string }) {
  return (
    <View style={styles.counter}>
      <Text style={styles.counterNum}>{value.toLocaleString('en-US')}</Text>
      <Txt v="small">{label}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { flex: 1, alignItems: 'center', padding: spacing.page },
  titleBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, marginTop: spacing.sm, paddingLeft: 24 },
  name: { color: colors.onPhotoDim, fontSize: 13, ...F.medium },
  counters: { flexDirection: 'row', backgroundColor: colors.card, borderRadius: radius.lg, paddingVertical: spacing.lg },
  counter: { flex: 1, alignItems: 'center', gap: 2 },
  counterNum: { color: colors.text, fontSize: 28, ...F.semibold, fontVariant: ['tabular-nums'] },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm + 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 56 },
});
