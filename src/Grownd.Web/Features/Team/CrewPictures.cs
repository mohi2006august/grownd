using System.Globalization;
using Microsoft.AspNetCore.Html;

namespace Grownd.Web.Features.Team;

/// <summary>
/// Places the drawn pictures of the team page. Everything is measured in units from the middle of a suit or a window, x to the right and y up.
/// team.css knows how large a unit is.
/// </summary>
public static class CrewPictures
{
    // Each picture's width and height, and the spot in it (from its top left) that `Layer` places. tools/render-stills prints these.
    private static readonly Dictionary<string, (double W, double H, double X, double Y)> Art = new()
    {
        ["explorer-body"] = (3.526, 2.895, 1.163, 0.209), ["explorer-helmet"] = (3.216, 3.221, 1.606, 2.965), ["explorer-wave"] = (1.747, 1.584, 1.478, 1.031),
        ["maker-body"] = (3.689, 2.921, 2.504, 0.345), ["maker-helmet"] = (3.216, 2.779, 1.606, 2.524), ["maker-wave"] = (1.726, 1.579, 0.271, 1.017),
        ["dreamer-body"] = (3.363, 3.7, 1.138, 0.974), ["dreamer-helmet"] = (3.216, 3.484, 1.606, 3.229), ["dreamer-wave"] = (1.816, 1.516, 1.531, 0.935),
        ["shine"] = (2.007, 2.007, 1.001, 1.98), ["visor"] = (2.014, 2.007, 1.008, 1.98), ["propeller"] = (1.632, 0.268, 0.816, 0.136),
        ["paper-plane"] = (5.406, 2.524, 2.885, 1.876), ["ring-back"] = (4.806, 1.478, 2.404, 1.005), ["ring-front"] = (4.806, 1.533, 2.404, 0.527),
        ["explorer-window"] = (5.24, 5.665, 2.668, 3.09), ["maker-window"] = (5.15, 5.15, 2.575, 2.575), ["dreamer-window"] = (5.185, 5.535, 2.575, 2.96),
        ["moon-lime"] = (0.512, 0.512, 0.256, 0.256), ["moon-aqua"] = (0.512, 0.512, 0.256, 0.256),
        ["balloon-lime"] = (1.7, 2.227, 0.85, 1.039), ["balloon-aqua"] = (1.7, 2.227, 0.85, 1.039), ["balloon-periwinkle"] = (1.7, 2.227, 0.85, 1.039),
    };

    private static string N(double value) => value.ToString("0.###", CultureInfo.InvariantCulture);

    // A picture with its spot at (x, y), `depth` units closer to us than the suit. Anything `later` is fetched once the page stands.
    public static IHtmlContent Layer(string art, double x = 0, double y = 0, double depth = 0, string more = "", bool later = false)
    {
        var (w, h, px, py) = Art[art];
        return new HtmlString($"<img class=\"layer {more}\" src=\"/img/crew/{art}.webp\" alt=\"\" draggable=\"false\"{(later ? " loading=\"lazy\"" : "")} style=\"--w:{N(w)};--h:{N(h)};--px:{N(px)};--py:{N(py)};--ax:{N(x)};--ay:{N(y)};--z:{N(depth)}\">");
    }

    // A balloon with its middle at (x, y), on a string that is tied to the explorer's wrist.
    public static IHtmlContent Balloon(string colour, double x, double y, int turn)
    {
        const double wristX = 1.52, wristY = -0.42;
        double across = x - wristX, up = y - wristY - 0.94;
        return new HtmlString($"<span class=\"lift ride\" style=\"--ax:{N(wristX)};--ay:{N(wristY)};--z:-0.6;--turn:{turn}\"><i style=\"height:calc({N(Math.Sqrt(across * across + up * up))} * var(--m));rotate:{N(Math.Atan2(across, up) * 180 / Math.PI)}deg\"></i>" +
            $"<img src=\"/img/crew/balloon-{colour}.webp\" alt=\"\" draggable=\"false\" loading=\"lazy\" style=\"--ox:{N(x - wristX)};--oy:{N(y - wristY)}\"></span>");
    }
}
