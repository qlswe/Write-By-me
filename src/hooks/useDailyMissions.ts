import { useState, useEffect, useCallback } from 'react';
import { dailyMissionsEngine } from '../utils/dailyMissionsEngine';
import { DailyMissionsState, DailyMission } from '../types/dailyMissions';

export function useDailyMissions() {
  const [state, setState] = useState<DailyMissionsState>(() => dailyMissionsEngine.getState());
  const [timeRemaining, setTimeRemaining] = useState<string>(() => dailyMissionsEngine.formatTimeRemaining());

  useEffect(() => {
    setState(dailyMissionsEngine.getState());
    const unsubscribe = dailyMissionsEngine.subscribe(() => {
      setState(dailyMissionsEngine.getState());
    });

    // Update countdown timer every second
    const interval = setInterval(() => {
      setTimeRemaining(dailyMissionsEngine.formatTimeRemaining());
    }, 1000);

    return () => {
      unsubscribe();
      clearInterval(interval);
    };
  }, []);

  const claimReward = useCallback((missionId: string) => {
    return dailyMissionsEngine.claimReward(missionId);
  }, []);

  const claimAll = useCallback(() => {
    return dailyMissionsEngine.claimAll();
  }, []);

  const claimGrandChest = useCallback(() => {
    return dailyMissionsEngine.claimGrandDailyChest();
  }, []);

  const rerollMission = useCallback((missionId: string) => {
    return dailyMissionsEngine.rerollMission(missionId);
  }, []);

  const unclaimedCount = state.missions.filter(m => m.completed && !m.claimed).length;
  const completedCount = state.missions.filter(m => m.completed).length;
  const totalCount = state.missions.length;
  const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return {
    ...state,
    timeRemaining,
    unclaimedCount,
    completedCount,
    totalCount,
    progressPercent,
    claimReward,
    claimAll,
    claimGrandChest,
    rerollMission
  };
}
