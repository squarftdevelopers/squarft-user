import { fetchNearbyLandmarks } from '../services/geocoding/nearbyLandmarks';
import { getStoredProjectCoordinate } from '../services/geocoding/utils';

const originalFetch = global.fetch;
const originalMode = process.env.EXPO_PUBLIC_MAPS_NEARBY_MODE;
const args = {latitude:'22', longitude:'75', apiKey:'test'};
beforeEach(() => { process.env.EXPO_PUBLIC_MAPS_NEARBY_MODE = 'combined'; });
afterEach(() => {
  global.fetch = originalFetch;
  if (originalMode == null) delete process.env.EXPO_PUBLIC_MAPS_NEARBY_MODE;
  else process.env.EXPO_PUBLIC_MAPS_NEARBY_MODE = originalMode;
});

test('complete pairs only, with canonical project coordinates preferred', () => {
  expect(getStoredProjectCoordinate({latitude:22,lng:75})).toBeNull();
  expect(getStoredProjectCoordinate({lat:90.5,lng:75})).toBeNull();
  expect(getStoredProjectCoordinate({location_latitude:'22',location_longitude:'75'}))
    .toEqual({latitude:22,longitude:75});
  expect(getStoredProjectCoordinate({latitude:22,longitude:75,lat:23,lng:76}))
    .toEqual({latitude:22,longitude:75});
});

test('trial requests six types in one call and preserves distance sorting and shape', async () => {
  const places = [3,1,1,2,99].map(i=>({id:String(i),displayName:{text:'Site '+i},
    location:{latitude:22+i/1000,longitude:75},types:['train_station']}));
  global.fetch = jest.fn(async()=>({ok:true,json:async()=>({places})}));
  const cards = await fetchNearbyLandmarks(args);
  expect(global.fetch).toHaveBeenCalledTimes(1);
  const options = global.fetch.mock.calls[0][1];
  expect(JSON.parse(options.body).includedTypes).toHaveLength(6);
  expect(cards.map(item=>item.id)).toEqual(['1','2','3']);
  expect(cards[0]).toMatchObject({name:'Site 1',icon:'train-outline',distance:'111 m'});
});

test('insufficient results retain the original six category fallback', async () => {
  global.fetch = jest.fn(async()=>({ok:true,json:async()=>({status:'OK',results:[],places:[]})}));
  expect(await fetchNearbyLandmarks(args)).toEqual([]);
  expect(global.fetch).toHaveBeenCalledTimes(7);
});

test('a forbidden trial request backs off and both attempts still use legacy', async () => {
  global.fetch = jest.fn(async()=>({ok:true,json:async()=>({status:'OK',results:[]})}))
    .mockResolvedValueOnce({ok:false,status:403});
  await fetchNearbyLandmarks(args);
  await fetchNearbyLandmarks(args);
  expect(global.fetch.mock.calls.filter(([url])=>url.includes('searchNearby'))).toHaveLength(1);
  expect(global.fetch).toHaveBeenCalledTimes(13);
});
