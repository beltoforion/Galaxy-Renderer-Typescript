/**
 * Cumulative distribution of the star radii.
 *
 * The surface brightness is the sum of an exponential disk (Freeman) and a
 * de Vaucouleurs bulge, the red curve of figure 5.2 in the article
 * "Rendering spiral galaxies" (https://beltoforion.de/en/spiral_galaxy_renderer).
 * With the dimensionless radius x = R / R_D and the central disk brightness
 * I_0 as unit:
 *
 *     disk  = exp(-x)
 *     bulge = 0.5 * exp(-7.669 * ((x / 0.5)^0.25 - 1))
 *     I(R)  = disk + bulge
 *
 * The bulge has its half-light radius at R_e = 0.5 R_D, where its surface
 * brightness is I_e = 0.5 I_0.
 *
 * A star radius is drawn according to the light of the whole ring at that
 * radius. The distribution therefore integrates R * I(R) from the centre and
 * is normalised with the integral up to the outer radius. The constant
 * factor 2 pi cancels.
 */
export class CumulativeDistributionFunction
{
    // Number of integration intervals between the centre and the outer radius
    private static readonly NUM_STEPS : number = 1000;

    private radii : number[] = [0];
    private probabilities : number[] = [0];

    /**
     * @param diskScaleLength Scale length R_D of the exponential disk.
     * @param maxRadius       Outer radius of the distribution.
     */
    public constructor(diskScaleLength : number, maxRadius : number)
    {
        if (!(diskScaleLength > 0) || !(maxRadius > 0))
            throw new RangeError("CumulativeDistributionFunction: scale length and radius must be positive");

        // Light of the ring at radius r, up to the constant factor 2 pi * R_D
        const ringLight = (r : number) : number => {
            const x = r / diskScaleLength;
            return x * CumulativeDistributionFunction.surfaceBrightness(x);
        };

        const n : number = CumulativeDistributionFunction.NUM_STEPS;
        let lightPrev : number = 0;   // ringLight(0) == 0
        let total : number = 0;
        for (let i = 1; i <= n; i++)
        {
            // Quadratic spacing resolves the steep bulge profile at small radii
            const r : number = maxRadius * (i / n) ** 2;
            const rPrev : number = this.radii[i - 1];
            const light : number = ringLight(r);

            // Simpson's rule on [rPrev, r]
            total += (r - rPrev) * (lightPrev + 4 * ringLight((rPrev + r) / 2) + light) / 6;
            this.radii.push(r);
            this.probabilities.push(total);
            lightPrev = light;
        }

        for (let i = 1; i <= n; i++)
            this.probabilities[i] /= total;
    }

    /**
     * Surface brightness in units of the central disk brightness at x = R / R_D.
     */
    public static surfaceBrightness(x : number) : number
    {
        const disk : number = Math.exp(-x);
        const bulge : number = 0.5 * Math.exp(-7.669 * (Math.pow(x / 0.5, 0.25) - 1));
        return disk + bulge;
    }

    /**
     * Radius below which the fraction p of the light is found (0 <= p <= 1).
     */
    public valFromProb(p : number) : number
    {
        return CumulativeDistributionFunction.interpolate(p, this.probabilities, this.radii);
    }

    /**
     * Fraction of the light within radius r (0 <= r <= maximum radius).
     */
    public probFromVal(r : number) : number
    {
        return CumulativeDistributionFunction.interpolate(r, this.radii, this.probabilities);
    }

    // Linear interpolation in the strictly increasing table "from"
    private static interpolate(value : number, from : number[], to : number[]) : number
    {
        let lo : number = 0;
        let hi : number = from.length - 1;
        if (!(value >= from[lo] && value <= from[hi]))
            throw new RangeError("CumulativeDistributionFunction: value out of range");

        while (hi - lo > 1)
        {
            const mid : number = Math.floor((lo + hi) / 2);
            if (from[mid] <= value)
                lo = mid;
            else
                hi = mid;
        }

        const t : number = (value - from[lo]) / (from[hi] - from[lo]);
        return to[lo] + t * (to[hi] - to[lo]);
    }
};
