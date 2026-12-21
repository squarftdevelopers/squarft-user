import { describe, expect, it } from '@jest/globals';
import { buildVisitOptions } from '../services/visitBookingOptions';

describe('site visit property images', () => {
    it('uses the property-specific image instead of the project cover for each option', () => {
        const options = buildVisitOptions({
            imageMain: 'project-cover.jpg',
            floorPlans: [
                {
                    id: 'apartment-id',
                    property_id: 'apartment-id',
                    configuration: '3 BHK',
                    property_subtype: 'apartment',
                    image: 'project-cover.jpg',
                },
                {
                    id: 'plot-id',
                    property_id: 'plot-id',
                    configuration: 'Standard plot',
                    property_subtype: 'plot',
                    image: 'project-cover.jpg',
                },
            ],
            property_images: [
                { property_id: 'apartment-id', url: 'apartment.jpg' },
                { property_id: 'plot-id', url: 'plot.jpg' },
            ],
        });

        expect(options.map(({ property_id, image }) => [property_id, image])).toEqual([
            ['apartment-id', 'apartment.jpg'],
            ['plot-id', 'plot.jpg'],
        ]);
    });
});
