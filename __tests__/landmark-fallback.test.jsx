import React from 'react';
import { act, render, screen } from '@testing-library/react-native';
import Highlights from '../components/projectDetail/Highlights';
import { fetchNearbyLandmarks } from '../services/geocoding/nearbyLandmarks';

jest.mock('expo-constants', () => ({ expoConfig: { extra: { EXPO_PUBLIC_GOOGLE_MAPS_API_KEY: 'test' } } }));
jest.mock('expo-router', () => ({ router: {} }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Icon', MaterialCommunityIcons: 'Icon' }));
jest.mock('../services/geocoding/nearbyLandmarks', () => ({ fetchNearbyLandmarks: jest.fn() }));
const project = { latitude: 22, longitude: 75, landmarks: [] };
beforeEach(() => { jest.useFakeTimers(); fetchNearbyLandmarks.mockReset().mockResolvedValue([]); });
afterEach(() => jest.useRealTimers());

test('backend landmarks win without a Google batch while pending', async () => {
  await render(<Highlights project={project} pendingId="a" />);
  expect(fetchNearbyLandmarks).not.toHaveBeenCalled();
  const loaded = {...project, landmarks:[{id:1, name:'Local School', category:'school', distance:'50 m'}]};
  await screen.rerender(<Highlights project={loaded} />);
  expect(screen.getByText('Local School')).toBeTruthy();
  expect(fetchNearbyLandmarks).not.toHaveBeenCalled();
});

test('an empty response starts fallback immediately', async () => {
  await render(<Highlights project={project} pendingId="a" />);
  await screen.rerender(<Highlights project={project} />);
  expect(fetchNearbyLandmarks).toHaveBeenCalledTimes(1);
});

test('a stalled response falls back once, even if it later returns empty', async () => {
  await render(<Highlights project={project} pendingId="a" />);
  await act(async () => { jest.advanceTimersByTime(1500); });
  await screen.rerender(<Highlights project={project} />);
  expect(fetchNearbyLandmarks).toHaveBeenCalledTimes(1);
});
