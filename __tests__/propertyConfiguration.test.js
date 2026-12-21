import { describe, expect, it } from '@jest/globals';
import {
    getProjectPropertyCardConfig,
    getUniqueProjectPropertyVariants,
} from '../services/propertyConfiguration';

describe('project-detail property card configuration', () => {
    it('shows BHK and sub_type for residential properties', () => {
        expect(getProjectPropertyCardConfig({
            type: 'residential',
            bedrooms: 3,
            sub_type: 'apartment',
        })).toBe('3 BHK • Apartment');
    });

    it('shows only sub_type for commercial properties', () => {
        expect(getProjectPropertyCardConfig({
            type: 'commercial',
            bedrooms: 2,
            sub_type: 'showroom',
        })).toBe('Showroom');
    });

    it('prefers sub_type over the legacy property_subtype field', () => {
        expect(getProjectPropertyCardConfig({
            property_type: 'commercial',
            sub_type: 'office',
            property_subtype: 'commercial_unit',
        })).toBe('Office');
    });

    it('keeps only one representative variant per configuration', () => {
        const variants = [
            { id: 'apartment-1', configuration: '3 BHK', property_subtype: 'apartment' },
            { id: 'apartment-2', configuration: '3 BHK', property_subtype: 'apartment' },
            { id: 'plot-1', configuration: 'Standard plot', property_subtype: 'plot' },
        ];

        expect(getUniqueProjectPropertyVariants(variants).map((variant) => variant.id))
            .toEqual(['apartment-1', 'plot-1']);
    });
});
