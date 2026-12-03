using FraminghamRisk.Domain;

namespace FraminghamRisk.Api.Ai;

// Rule-based explanation used when no AI provider is configured or a call fails.
public class FallbackExplainer : IRiskExplainer
{
    // Tips that apply only when a risk factor is present, in priority order.
    private static readonly (Func<PatientInput, bool> Applies, string Text)[] TargetedTips =
    [
        (i => i.Smoker, "Stopping smoking is one of the most effective ways to lower " +
            "cardiovascular risk; your healthcare provider can suggest support options."),
        (i => i.SystolicBp >= 140, "Your blood pressure is on the higher side. Regular " +
            "monitoring and a conversation with your doctor may help."),
        (i => i.TotalCholesterol > 5.2, "A heart-healthy diet lower in saturated fat can " +
            "help manage cholesterol levels."),
    ];

    private static readonly string[] GeneralTips =
    [
        "Aim for regular physical activity, such as about 150 minutes of moderate exercise " +
            "per week, as generally recommended.",
        "Discuss these results with a qualified healthcare professional for advice tailored " +
            "to you.",
    ];

    public Task<Explanation> ExplainAsync(
        PatientInput input, RiskResult result, CancellationToken ct = default)
    {
        var summary =
            $"Based on the information provided, the estimated 10-year risk of cardiovascular " +
            $"disease is {result.RiskPercent}%, which is considered " +
            $"{result.Level.ToString().ToLowerInvariant()} risk. The corresponding \"heart age\" " +
            $"is {result.HeartAge} years. This is a general estimate, not a diagnosis.";

        var top = TargetedTips
            .Where(tip => tip.Applies(input))
            .Select(tip => tip.Text)
            .Concat(GeneralTips)
            .Take(4)
            .ToList();
        return Task.FromResult(new Explanation(summary, top, "fallback"));
    }
}
