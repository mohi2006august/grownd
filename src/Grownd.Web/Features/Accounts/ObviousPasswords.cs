using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Identity;

namespace Grownd.Web.Features.Accounts;

/// <summary>
/// Refuses the passwords that someone would guess first. It adds up how much there is to guess, and wants 8: one for each letter, number or sign,
/// but only 3 for a common word, and 1 for a year, a row of keys such as 12345 or qwerty, or the same thing again. The admin's own name and words like
/// GROWND are welcome, but they count for nothing. Writing pa$$w0rd does not help.
/// </summary>
public partial class ObviousPasswords : IPasswordValidator<AdminUser>
{
    private const int Enough = 8;

    private static readonly string[] CountForNothing = ["password", "grownd", "qwerty", "123456", "letmein", "welcome", "london"];

    /// <summary>What people build long passwords from. Add a word if you see it in one of the lists of common passwords.</summary>
    private static readonly string[] CommonWords = """
        abcd access account action admin administrator adventure alpha amazing america anderson andrea andrew android angel angela angels animal anthony apple april arsenal
        asdf ashley astonvilla august australia austin autumn awesome baby babygirl back badboy bailey ball banana barbie barcelona baseball basketball batman batterystaple beach bear
        beautiful beauty benjamin best beyonce bigdog bird birmingham bitcoin black blackberry blessed blue boomer boston brandon brazil bright britain brooklyn brother brown bubbles buddy buster
        butterfly camera canada captain carlos casper caterpillar celtic champion change changeme charles charlie charlotte cheese chelsea cherry chester chicago chicken children chocolate chris christ
        christian christmas christopher city classroom coffee computer cookie cool corvette country cowboy crazy creative cricket crystal curiosity daddy dakota dallas daniel danielle darkness dashboard
        david december default delta destiny diamond discovery disney doctor dolphin donald dragon dream eagle eagles education edward einstein elephant elizabeth emily enquiry england enter eric
        europe everton example experiment facebook falcon family father february ferrari fire flower flowers football forest forever fortnite france freddy free freedom friday friend friends fuzzy
        galaxy gaming garden garfield gemini general george gerald germany ginger girl giants gmail godzilla gold golden goldfish good google gordon great green guest guitar gunner hammer hannah
        happy harley harry harrypotter heart heather heaven hello hellokitty hello123 helpme hockey holiday home honda honey hotmail house hunter hunting iceman iloveyou india inside instagram internet
        ireland isabella jack jackson jacob jaguar james january jasmine jason jennifer jeremy jessica jesus john johnny johnson jonathan jordan joseph joshua july june junior juventus kevin
        killer king kings kitty lakers laura lauren learning leeds legend leicester lemon leonardo liberty lightning lion little liverpool login lollipop love lovely lover loveyou lucky maggie
        magic manager manchester march marina marine mario market martin marvel master matrix matthew maverick melissa mercedes merlin michael michelle mickey microsoft midnight mine minecraft mister mohamed
        mohammed monday money monkey monster moon morgan mother mountain muffin muhammad mummy music mustang myspace naruto nascar natasha newcastle newpass newyork nicholas nicole nigeria ninja nintendo
        nothing november number october office oliver olivia orange pakistan panda paris passion passw password patricia patrick peaches peanut pepper peter phoenix phone pickle pink pirate player
        please pokemon police porsche portugal power precious prince princess private purple qazwsx queen rabbit rachel rainbow ranger rangers realmadrid rebecca red123 redsox richard robert roblox rock
        rocket ronaldo rose runner samantha samsung sandra saturday scarlet school science scooter scorpion scotland scott sebastian secret secure security september server service shadow shannon shelby silver
        simple skippy slayer smile smith smokey snickers snoopy snowball soccer soldier sophie southampton spain sparky spiderman spring squirrel star starwars station steelers stephen steven strawberry student
        success sugar summer sunday sunflower sunshine super superman superstar support sweet sweetheart sweetie sydney system taylor teacher teddy teddybear temp temporary tennis test testing thanks thomas
        thunder thursday tiffany tiger tigger time tinkerbell today tomorrow tottenham trustno train travel trinity trouble tuesday turtle twitter united user vampire vanessa victor victoria victory
        video viking villa violet virginia walter warrior wednesday westham whatever whatsapp white wildcat william williams willow windows winner winter wizard wolf wolverine woman wonder workshop world
        yamaha yankees yellow yourself youtube zebra zombie correcthorse
        """.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries);

    /// <summary>Keys next to each other: along a row, down a column, in a zigzag, and the alphabet. They also count backwards.</summary>
    private static readonly string[] Rows = Both(["01234567890", "abcdefghijklmnopqrstuvwxyz", "qwertyuiop", "asdfghjkl", "zxcvbnm", "!@#$%^&*()", "!\"£$%^&*()",
        "1qaz", "2wsx", "3edc", "4rfv", "5tgb", "6yhn", "7ujm", "1q2w3e4r5t6y7u8i9o0p", "q1w2e3r4t5y6u7i8o9p0"]);

    /// <summary>What people type in place of a letter.</summary>
    private static readonly HashSet<(char Typed, char Letter)> Swaps =
        [('4', 'a'), ('@', 'a'), ('8', 'b'), ('3', 'e'), ('9', 'g'), ('6', 'g'), ('1', 'i'), ('!', 'i'), ('1', 'l'), ('0', 'o'), ('5', 's'), ('$', 's'), ('7', 't')];

    public Task<IdentityResult> ValidateAsync(UserManager<AdminUser> manager, AdminUser admin, string? password)
    {
        string[] aboutThem = [.. admin.Name.Split(' '), .. admin.Email!.Split('@'), .. NoLetters().Split(admin.Email)];
        var forNothing = CountForNothing.Concat(aboutThem.Where(word => word.Length > 2).Select(word => word.ToLowerInvariant())).Distinct().ToArray();

        return Task.FromResult(ToGuess(password!.ToLowerInvariant(), forNothing) >= Enough
            ? IdentityResult.Success
            : IdentityResult.Failed(new IdentityError { Code = "PasswordObvious", Description = "That one is easy to guess. Add another word or two. Common words, years and rows like 12345 count for little, and your name, GROWND and London for nothing" }));
    }

    /// <summary>Goes through the password from left to right. For every place it knows the least that someone would have to guess to get there.</summary>
    private static int ToGuess(string password, string[] forNothing)
    {
        var least = Enumerable.Repeat(int.MaxValue, password.Length + 1).ToArray();
        least[0] = 0;
        for (var here = 0; here < password.Length; here++)
        {
            void Skip(int letters, int points) => least[here + letters] = Math.Min(least[here + letters], least[here] + points);

            Skip(1, here > 0 && password[here] == password[here - 1] ? 0 : 1);
            foreach (var word in forNothing.Where(word => IsHere(password, here, word)))
                Skip(word.Length, 0);
            foreach (var word in CommonWords.Where(word => IsHere(password, here, word)))
                Skip(word.Length, 3);
            if (Year().IsMatch(password[here..]))
                Skip(4, 1);
            for (var letters = 3; here + letters <= password.Length; letters++)
            {
                var part = password.Substring(here, letters);
                if (Rows.Any(row => row.Contains(part)) || password[..here].EndsWith(part))
                    Skip(letters, 1);
            }
        }
        return least[^1];
    }

    private static bool IsHere(string password, int here, string word) =>
        here + word.Length <= password.Length && word.Index().All(letter => password[here + letter.Index] == letter.Item || Swaps.Contains((password[here + letter.Index], letter.Item)));

    private static string[] Both(string[] rows) => [.. rows, .. rows.Select(row => string.Concat(row.Reverse()))];

    [GeneratedRegex("^(?:19[4-9]|20[0-4])[0-9]")]
    private static partial Regex Year();

    [GeneratedRegex(@"[^\p{L}\p{N}]+")]
    private static partial Regex NoLetters();
}
