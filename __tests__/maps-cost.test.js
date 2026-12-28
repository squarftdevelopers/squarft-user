import { createPlacesSession } from '../services/geocoding/placesSession';
import { fetchNearbyLandmarks } from '../services/geocoding/nearbyLandmarks';
import { GeocodingService } from '../services/geocoding/GeocodingService';
import { processProjectsForMap } from '../services/geocoding/processor';
import reducer, { fetchFloorPlansThunk, fetchLandmarksThunk } from '../store/slices/projectSlice';

jest.mock('../services/projectApi', () => ({ projectApi: {} }));
jest.mock('../services/projectDisplay', () => ({}));
const originalFetch = global.fetch;
afterEach(() => { global.fetch = originalFetch; jest.restoreAllMocks(); });

test('one prediction token per intent and rotation on selection or inactivity', () => {
  const session = createPlacesSession();
  const token = session.prediction();
  expect(session.prediction()).toBe(token);
  expect(session.end()).toBe(token);
  const next = session.prediction();
  expect(next).not.toBe(token);
  jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 130000);
  expect(session.prediction()).not.toBe(next);
});

test('late landmark results cannot replace a newer request for the same slug', () => {
  let state = reducer(undefined, fetchFloorPlansThunk.pending('floor', 'one'));
  state = reducer(state, fetchLandmarksThunk.pending('a', 'one'));
  state = reducer(state, fetchLandmarksThunk.pending('b', 'one'));
  state = reducer(state, fetchLandmarksThunk.fulfilled({ data: [1] }, 'a', 'one'));
  expect(state.landmarkRequest.id).toBe('b');
  state = reducer(state, fetchLandmarksThunk.fulfilled({ data: [2] }, 'b', 'one'));
  expect(state.landmarkRequest).toBeNull();
  expect(state.landmarks).toEqual([2]);
});

test('two simultaneous requests share six categories and keep the nearest three', async () => {
  let counter = 0;
  global.fetch = jest.fn(async () => ({ json: async () => ({
    status: 'OK', results: [{ place_id: String(++counter), geometry: { location: { lat: 22 + counter / 1000, lng: 75 } } }],
  }) }));
  const args = { apiKey: 'test', latitude: 22, longitude: 75 };
  const [a,b] = await Promise.all([fetchNearbyLandmarks(args), fetchNearbyLandmarks(args)]);
  expect(global.fetch).toHaveBeenCalledTimes(6);
  expect(a).toEqual(b);
  expect(a.map(item => item.id)).toEqual(['1','2','3']);
  await fetchNearbyLandmarks(args);
  expect(global.fetch).toHaveBeenCalledTimes(12);
});

test('empty lookups retry, concurrent identical addresses share and successful results cache', async () => {
  const service = new GeocodingService({ apiKey: 'test' });
  global.fetch = jest.fn()
    .mockResolvedValueOnce({ok:true, json:async()=>({status:'ZERO_RESULTS'})})
    .mockResolvedValue({ok:true, json:async()=>({status:'OK',results:[{geometry:{location:{lat:22,lng:75}}}]})});
  await Promise.all([service.geocodeAddress('Indore'), service.geocodeAddress('Indore')]);
  expect(global.fetch).toHaveBeenCalledTimes(1);
  expect(await service.geocodeAddress('Indore')).toEqual({latitude:22,longitude:75});
  await service.geocodeAddress('Indore');
  expect(global.fetch).toHaveBeenCalledTimes(2);
});

test('stored coordinates skip lookup and duplicate addresses still produce both pins', async () => {
  const service = { geocodeBatch: jest.fn(async addresses =>
    new Map(addresses.map(a => [a, {latitude:22,longitude:75}]))) };
  const items = await processProjectsForMap([{latitude:23,longitude:74},{city:'Indore'},{city:'Indore'}], service);
  expect(service.geocodeBatch.mock.calls[0][0]).toEqual(['Indore']);
  expect(items).toHaveLength(3);
  expect(items[0].source).toBe('stored');
});
