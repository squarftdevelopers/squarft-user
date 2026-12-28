import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import LocationPicker from '../app/(screens)/location-picker';

jest.mock('expo-constants', () => ({ expoConfig: { extra: { EXPO_PUBLIC_GOOGLE_MAPS_API_KEY: 'test' } } }));
jest.mock('expo-router', () => ({ router: {} }));
jest.mock('expo-location', () => ({ reverseGeocodeAsync: async () => [] }));
jest.mock('react-redux', () => ({ useDispatch: () => jest.fn(), useSelector: fn => fn({filter:{}}) }));
jest.mock('../components/MapWithLayers', () => 'Map');
jest.mock('react-native-maps', () => ({ Marker: 'Marker' }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Icon', MaterialCommunityIcons: 'Icon' }));
const originalFetch = global.fetch;
afterEach(() => { global.fetch = originalFetch; jest.useRealTimers(); });

test('selected address terminates the same session and does not trigger another prediction', async () => {
  jest.useFakeTimers();
  global.fetch = jest.fn(async url => ({json: async () => url.includes('autocomplete')
    ? { status:'OK', predictions:[{place_id:'one',description:'Indore, India'}] }
    : { status:'OK', result:{geometry:{location:{lat:22,lng:75}}} }}));
  await render(<LocationPicker />);
  const input = screen.getByPlaceholderText('Search area, street or landmark');
  const advance = () => act(async () => { jest.advanceTimersByTime(400); });
  await fireEvent.changeText(input,'Ind');
  await advance();
  await fireEvent.press(screen.getByText('Indore, India'));
  await advance();
  expect(global.fetch).toHaveBeenCalledTimes(2);
  const tokenAt = i => new URL(global.fetch.mock.calls[i][0]).searchParams.get('sessiontoken');
  expect(tokenAt(0)).toBeTruthy();
  expect(tokenAt(1)).toBe(tokenAt(0));
  await fireEvent.changeText(input,'Bhopal');
  await advance();
  expect(tokenAt(2)).not.toBe(tokenAt(0));
});
