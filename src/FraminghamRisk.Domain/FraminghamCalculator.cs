using System.Globalization;

namespace FraminghamRisk.Domain;

// Framingham 10-year CVD risk score (ported from FraminghamCalculator.js).
public class FraminghamCalculator
{
    // [Male, Female], index 0 = score of -3
    private static readonly (string Male, string Female)[] CvdRiskTable =
    {
        ("<1", "<1"), ("1.1", "<1"), ("1.4", "1.0"), ("1.6", "1.2"), ("1.9", "1.5"),
        ("2.3", "1.7"), ("2.8", "2.0"), ("3.3", "2.3"), ("3.9", "2.8"), ("4.7", "3.3"),
        ("5.6", "3.9"), ("6.7", "4.5"), ("7.9", "5.3"), ("9.4", "6.3"), ("11.2", "7.3"),
        ("13.3", "8.6"), ("15.6", "10.0"), ("18.4", "11.7"), ("21.6", "13.7"),
        ("25.3", "15.9"), ("29.4", "18.5"), (">30", "21.5"), (">30", "24.8"),
        (">30", "27.5"), (">30", ">30"),
    };

    // [Male, Female], index 0 = score of -1
    private static readonly (string Male, string Female)[] HeartAgeTable =
    {
        ("<30", "<30"), ("30", "<30"), ("32", "31"), ("34", "34"), ("36", "36"),
        ("38", "39"), ("40", "42"), ("42", "45"), ("45", "48"), ("48", "51"),
        ("51", "55"), ("54", "59"), ("57", "64"), ("60", "68"), ("64", "73"),
        ("68", "79"), ("72", ">80"), ("76", ">80"), (">80", ">80"),
    };

    public RiskResult Calculate(PatientInput input)
    {
        Validate(input);

        int points =
            AgeScore(input.Age, input.Sex) +
            CholesterolScore(input.TotalCholesterol, input.Sex) +
            HdlScore(input.Hdl) +
            BloodPressureScore(input.SystolicBp, input.Sex, input.BpTreated) +
            SmokingScore(input.Smoker, input.Sex) +
            DiabetesScore(input.Diabetic, input.Sex);

        int riskIndex = Math.Clamp(points + 3, 0, CvdRiskTable.Length - 1);
        int heartIndex = Math.Clamp(points + 1, 0, HeartAgeTable.Length - 1);

        string risk = Column(CvdRiskTable[riskIndex], input.Sex);
        string heartAge = Column(HeartAgeTable[heartIndex], input.Sex);

        return new RiskResult(points, risk, heartAge, Level(risk));
    }

    private static string Column((string Male, string Female) row, Sex sex)
        => BySex(sex, row.Male, row.Female);

    private static T BySex<T>(Sex sex, T male, T female) => sex == Sex.Male ? male : female;

    // Checked in order; the first failing rule's message is reported.
    private static readonly (Func<PatientInput, bool> IsInvalid, string Message)[] ValidationRules =
    [
        (i => i.Age < 30, "The Framingham calculator only applies to patients aged 30 and over."),
        (i => i.SystolicBp < 10, "Enter a systolic blood pressure of at least 10 mmHg."),
        // Written as !(x >= 0) so NaN fails too, matching the web app.
        (i => !(i.TotalCholesterol >= 0), "Total cholesterol must be 0 or greater."),
        (i => !(i.Hdl >= 0), "HDL must be 0 or greater."),
        // Upper limits catch typos (e.g. 1200 instead of 120) and keep junk
        // values out of the saved history.
        (i => i.Age > 120, "Enter an age of 120 or less."),
        (i => i.SystolicBp > 300, "Enter a systolic blood pressure of 300 mmHg or less."),
        (i => i.TotalCholesterol > 20, "Total cholesterol must be 20 mmol/L or less."),
        (i => i.Hdl > 10, "HDL must be 10 mmol/L or less."),
    ];

    private static void Validate(PatientInput input)
    {
        var failed = Array.Find(ValidationRules, rule => rule.IsInvalid(input));
        if (failed.Message is not null)
            throw new ValidationException(failed.Message);
    }

    private static int AgeScore(int age, Sex sex) => age switch
    {
        <= 34 => 0,
        <= 39 => 2,
        <= 44 => BySex(sex, 5, 4),
        <= 49 => BySex(sex, 7, 5),
        <= 54 => BySex(sex, 8, 7),
        <= 59 => BySex(sex, 10, 8),
        <= 64 => BySex(sex, 11, 9),
        <= 69 => BySex(sex, 13, 10),
        <= 74 => BySex(sex, 14, 11),
        _ => BySex(sex, 15, 12),
    };

    private static int CholesterolScore(double chol, Sex sex) => chol switch
    {
        < 4.1 => 0,
        < 5.2 => 1,
        < 6.2 => BySex(sex, 2, 3),
        <= 7.2 => BySex(sex, 3, 4),
        _ => BySex(sex, 4, 5),
    };

    private static int HdlScore(double hdl) => hdl switch
    {
        < 0.9 => 2,
        <= 1.19 => 1,
        <= 1.29 => 0,
        <= 1.6 => -1,
        _ => -2,
    };

    // Each band gives (male, female) points for untreated and treated BP.
    private static int BloodPressureScore(int systolic, Sex sex, bool treated)
    {
        var (untreated, onTreatment) = systolic switch
        {
            < 120 => ((-2, -3), (0, -1)),
            <= 129 => ((0, 0), (2, 2)),
            <= 139 => ((1, 1), (3, 3)),
            <= 149 => ((2, 2), (4, 5)),
            <= 159 => ((2, 4), (4, 6)),
            _ => ((3, 5), (5, 7)),
        };
        var (male, female) = treated ? onTreatment : untreated;
        return BySex(sex, male, female);
    }

    private static int SmokingScore(bool smoker, Sex sex) => smoker ? BySex(sex, 4, 3) : 0;

    private static int DiabetesScore(bool diabetic, Sex sex) => diabetic ? BySex(sex, 3, 4) : 0;

    private static RiskLevel Level(string riskPercent)
    {
        double v = double.Parse(riskPercent.Trim('<', '>'), CultureInfo.InvariantCulture);
        return v switch
        {
            < 10 => RiskLevel.Low,
            >= 20 => RiskLevel.High,
            _ => RiskLevel.Moderate,
        };
    }
}
