using Grownd.Web.Features.Enquiries;
using Xunit;

namespace Grownd.Tests;

/// <summary>Which phone numbers and email addresses the forms take. The numbers are ones that Ofcom keeps free for examples.</summary>
public class ContactDetailsTests
{
    [Theory]
    [InlineData("07700 900123", "07700 900123")]
    [InlineData("07700900123", "07700 900123")]
    [InlineData(" 07700-900-123 ", "07700 900123")]
    [InlineData("020 7946 0123", "020 7946 0123")]
    [InlineData("(020) 7946 0123", "020 7946 0123")]
    [InlineData("0207 946 0123", "020 7946 0123")]
    [InlineData("0161 496 0123", "0161 496 0123")]
    [InlineData("0113 496 0123", "0113 496 0123")]
    [InlineData("01632 960123", "01632 960123")]
    [InlineData("01632 96012", "01632 96012")] // a few places have one digit less
    [InlineData("0300 123 1234", "0300 123 1234")]
    [InlineData("0808 157 0123", "0808 157 0123")]
    [InlineData("0800 123 456", "0800 123 456")]
    [InlineData("+44 7700 900123", "07700 900123")]
    [InlineData("+44 (0)20 7946 0123", "020 7946 0123")]
    [InlineData("0044 20 7946 0123", "020 7946 0123")]
    [InlineData("447700900123", "07700 900123")] // how some phones fill it in
    [InlineData("\u202a+44 7700 900123\u202c", "07700 900123")] // copied from an address book, with its invisible marks
    [InlineData("020\u00a07946\u20110123", "020 7946 0123")] // copied from a website, with a fixed space and hyphen
    [InlineData("+353 86 123 4567", "+353861234567")]
    [InlineData("0033 1 99 00 12 34", "+33199001234")]
    [InlineData("+1 (212) 555-0123", "+12125550123")]
    [InlineData("+91 99999 00123", "+919999900123")]
    public void Takes_a_phone_number_however_it_is_written(string typed, string saved)
    {
        Assert.True(new PhoneNumberThatCanExistAttribute().IsValid(typed));
        Assert.Equal(saved, PhoneNumberThatCanExistAttribute.Tidy(typed));
        Assert.True(new PhoneNumberThatCanExistAttribute().IsValid(saved));
    }

    [Theory]
    [InlineData("07700 90012")]     // one digit missing
    [InlineData("07700 9001234")]   // one too many
    [InlineData("020 7946 012")]
    [InlineData("7946 0123")]       // no area code
    [InlineData("7700 900123")]     // no 0 or country code
    [InlineData("+44 7700 90012")]
    [InlineData("+44")]
    [InlineData("+0 7700 900123")]
    [InlineData("99999 00123")]     // from another country, without its code
    [InlineData("999")]
    [InlineData("0800 1111")]
    [InlineData("0909 879 0123")]   // costs a lot to call
    [InlineData("04700 900123")]    // no such numbers
    [InlineData("07777 777777")]    // made up
    [InlineData("00000 000000")]
    [InlineData("01234 567890")]
    [InlineData("07123 456789")]
    [InlineData("09876 543210")]
    [InlineData("+1 234 567 8901")]
    [InlineData("07700 900123 or 07700 900124")]
    [InlineData("ask for Sam")]
    [InlineData("07700 900123 Sam")]
    [InlineData("()- +")]
    public void Refuses_a_phone_number_that_cannot_be_right(string typed) => Assert.False(new PhoneNumberThatCanExistAttribute().IsValid(typed));

    [Theory]
    [InlineData("robin@visitor.example")]
    [InlineData("Robin.Example@GMAIL.com")]
    [InlineData("robin+grownd@gmail.com")]
    [InlineData("o'neil@riverside.southwark.sch.uk")]
    [InlineData("office_2@st-marys.lambeth.sch.uk")]
    [InlineData("robin@googlemail.com")]
    [InlineData("robin@hotmail.co.uk")]
    [InlineData("robin@yahoo.co.uk")]
    [InlineData("robin@yahoo.co.in")]
    [InlineData("robin@ymail.com")]
    [InlineData("robin@mail.com")]
    [InlineData("robin@outlook.de")]
    [InlineData("robin@btinternet.com")]
    [InlineData("robin@example.co")]
    [InlineData("robin@example.london")]
    [InlineData("robin@schule-münchen.example")]
    [InlineData("robin@xn--schule-mnchen-psb.xn--p1ai")]
    [InlineData(" robin@visitor.example ")]
    public void Takes_a_real_email_address(string typed) => Assert.True(new EmailAddressThatCanExistAttribute().IsValid(typed));

    [Theory]
    [InlineData("robin")]
    [InlineData("robin@")]
    [InlineData("@gmail.com")]
    [InlineData("robin@gmail")]
    [InlineData("robin@gmail.c")]
    [InlineData("robin@@gmail.com")]
    [InlineData("robin@gmail..com")]
    [InlineData("robin.@gmail.com")]
    [InlineData(".robin@gmail.com")]
    [InlineData("robin@gmail.com.")]
    [InlineData("robin@gmail.com,")]
    [InlineData("robin@gmail,com")]
    [InlineData("robin example@gmail.com")]
    [InlineData("robin@visitor.example, sam@visitor.example")]
    [InlineData("robin@192.0.2.1")]
    [InlineData("robin@gmial.com")]
    [InlineData("robin@GMAI.com")]
    [InlineData("robin@gmail.co")]
    [InlineData("robin@gmail.co.uk")]
    [InlineData("robin@gmail.con")]
    [InlineData("robin@hotmial.co.uk")]
    [InlineData("robin@outlok.com")]
    [InlineData("robin@riverside.sch.uk.con")]
    public void Refuses_an_email_address_with_a_typing_mistake(string typed) => Assert.False(new EmailAddressThatCanExistAttribute().IsValid(typed));
}
