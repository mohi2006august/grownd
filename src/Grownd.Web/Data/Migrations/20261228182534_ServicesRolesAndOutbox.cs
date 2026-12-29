using System;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Grownd.Web.Data.Migrations
{
    /// <inheritdoc />
    public partial class ServicesRolesAndOutbox : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_EmailAlerts_Enquiries_EnquiryId",
                table: "EmailAlerts");

            migrationBuilder.DropForeignKey(
                name: "FK_StatusChanges_Admins_ChangedById",
                table: "StatusChanges");

            migrationBuilder.DropForeignKey(
                name: "FK_StatusChanges_Enquiries_EnquiryId",
                table: "StatusChanges");

            migrationBuilder.RenameTable(
                name: "StatusChanges",
                newName: "EnquiryStatusHistory");

            migrationBuilder.RenameTable(
                name: "EmailAlerts",
                newName: "EmailOutbox");

            migrationBuilder.RenameIndex(
                name: "IX_StatusChanges_EnquiryId",
                table: "EnquiryStatusHistory",
                newName: "IX_EnquiryStatusHistory_EnquiryId");

            migrationBuilder.RenameIndex(
                name: "IX_StatusChanges_ChangedById",
                table: "EnquiryStatusHistory",
                newName: "IX_EnquiryStatusHistory_ChangedById");

            migrationBuilder.RenameIndex(
                name: "IX_EmailAlerts_State_NextTryAt",
                table: "EmailOutbox",
                newName: "IX_EmailOutbox_State_NextTryAt");

            migrationBuilder.RenameIndex(
                name: "IX_EmailAlerts_EnquiryId",
                table: "EmailOutbox",
                newName: "IX_EmailOutbox_EnquiryId");

            migrationBuilder.AddColumn<Guid>(
                name: "SubmissionId",
                table: "Enquiries",
                type: "char(36)",
                nullable: true,
                collation: "ascii_general_ci");

            migrationBuilder.AddColumn<int>(
                name: "Version",
                table: "Enquiries",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.CreateTable(
                name: "Roles",
                columns: table => new
                {
                    Id = table.Column<string>(type: "varchar(255)", nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    Name = table.Column<string>(type: "varchar(256)", maxLength: 256, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    NormalizedName = table.Column<string>(type: "varchar(256)", maxLength: 256, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ConcurrencyStamp = table.Column<string>(type: "longtext", nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Roles", x => x.Id);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "Services",
                columns: table => new
                {
                    Slug = table.Column<string>(type: "varchar(60)", maxLength: 60, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    Name = table.Column<string>(type: "varchar(100)", maxLength: 100, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    Category = table.Column<string>(type: "varchar(60)", maxLength: 60, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Services", x => x.Slug);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "AdminRoles",
                columns: table => new
                {
                    UserId = table.Column<string>(type: "varchar(255)", nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    RoleId = table.Column<string>(type: "varchar(255)", nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AdminRoles", x => new { x.UserId, x.RoleId });
                    table.ForeignKey(
                        name: "FK_AdminRoles_Admins_UserId",
                        column: x => x.UserId,
                        principalTable: "Admins",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_AdminRoles_Roles_RoleId",
                        column: x => x.RoleId,
                        principalTable: "Roles",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "RoleClaims",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    RoleId = table.Column<string>(type: "varchar(255)", nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ClaimType = table.Column<string>(type: "longtext", nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ClaimValue = table.Column<string>(type: "longtext", nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_RoleClaims", x => x.Id);
                    table.ForeignKey(
                        name: "FK_RoleClaims_Roles_RoleId",
                        column: x => x.RoleId,
                        principalTable: "Roles",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.InsertData(
                table: "Roles",
                columns: new[] { "Id", "ConcurrencyStamp", "Name", "NormalizedName" },
                values: new object[] { "administrator", "1", "Administrator", "ADMINISTRATOR" });

            // What is already in the database moves along. The names of the services are filled in when the site starts (see Service.cs).
            migrationBuilder.Sql("INSERT INTO AdminRoles (UserId, RoleId) SELECT Id, 'administrator' FROM Admins;");
            // The website fills in the names it knows when it starts. This is for what is no longer offered: "old-name" becomes "Old name".
            migrationBuilder.Sql("INSERT INTO Services (Slug, Name, Category) SELECT DISTINCT Experience, CONCAT(UPPER(LEFT(Experience, 1)), REPLACE(SUBSTRING(Experience, 2), '-', ' ')), 'Other' FROM Enquiries;");
            migrationBuilder.Sql("UPDATE EmailOutbox SET State = 'Pending' WHERE State = 'Waiting';");

            migrationBuilder.CreateIndex(
                name: "IX_Enquiries_Experience",
                table: "Enquiries",
                column: "Experience");

            migrationBuilder.CreateIndex(
                name: "IX_Enquiries_Status_ReceivedAt",
                table: "Enquiries",
                columns: new[] { "Status", "ReceivedAt" });

            migrationBuilder.CreateIndex(
                name: "IX_Enquiries_SubmissionId",
                table: "Enquiries",
                column: "SubmissionId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_AdminRoles_RoleId",
                table: "AdminRoles",
                column: "RoleId");

            migrationBuilder.CreateIndex(
                name: "IX_RoleClaims_RoleId",
                table: "RoleClaims",
                column: "RoleId");

            migrationBuilder.CreateIndex(
                name: "RoleNameIndex",
                table: "Roles",
                column: "NormalizedName",
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "FK_EmailOutbox_Enquiries_EnquiryId",
                table: "EmailOutbox",
                column: "EnquiryId",
                principalTable: "Enquiries",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_Enquiries_Services_Experience",
                table: "Enquiries",
                column: "Experience",
                principalTable: "Services",
                principalColumn: "Slug",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_EnquiryStatusHistory_Admins_ChangedById",
                table: "EnquiryStatusHistory",
                column: "ChangedById",
                principalTable: "Admins",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_EnquiryStatusHistory_Enquiries_EnquiryId",
                table: "EnquiryStatusHistory",
                column: "EnquiryId",
                principalTable: "Enquiries",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("UPDATE EmailOutbox SET State = 'Waiting' WHERE State = 'Pending';");

            migrationBuilder.DropForeignKey(
                name: "FK_EmailOutbox_Enquiries_EnquiryId",
                table: "EmailOutbox");

            migrationBuilder.DropForeignKey(
                name: "FK_Enquiries_Services_Experience",
                table: "Enquiries");

            migrationBuilder.DropForeignKey(
                name: "FK_EnquiryStatusHistory_Admins_ChangedById",
                table: "EnquiryStatusHistory");

            migrationBuilder.DropForeignKey(
                name: "FK_EnquiryStatusHistory_Enquiries_EnquiryId",
                table: "EnquiryStatusHistory");

            migrationBuilder.DropTable(
                name: "AdminRoles");

            migrationBuilder.DropTable(
                name: "RoleClaims");

            migrationBuilder.DropTable(
                name: "Services");

            migrationBuilder.DropTable(
                name: "Roles");

            migrationBuilder.DropIndex(
                name: "IX_Enquiries_Experience",
                table: "Enquiries");

            migrationBuilder.DropIndex(
                name: "IX_Enquiries_Status_ReceivedAt",
                table: "Enquiries");

            migrationBuilder.DropIndex(
                name: "IX_Enquiries_SubmissionId",
                table: "Enquiries");

            migrationBuilder.DropColumn(
                name: "SubmissionId",
                table: "Enquiries");

            migrationBuilder.DropColumn(
                name: "Version",
                table: "Enquiries");

            migrationBuilder.RenameTable(
                name: "EnquiryStatusHistory",
                newName: "StatusChanges");

            migrationBuilder.RenameTable(
                name: "EmailOutbox",
                newName: "EmailAlerts");

            migrationBuilder.RenameIndex(
                name: "IX_EnquiryStatusHistory_EnquiryId",
                table: "StatusChanges",
                newName: "IX_StatusChanges_EnquiryId");

            migrationBuilder.RenameIndex(
                name: "IX_EnquiryStatusHistory_ChangedById",
                table: "StatusChanges",
                newName: "IX_StatusChanges_ChangedById");

            migrationBuilder.RenameIndex(
                name: "IX_EmailOutbox_State_NextTryAt",
                table: "EmailAlerts",
                newName: "IX_EmailAlerts_State_NextTryAt");

            migrationBuilder.RenameIndex(
                name: "IX_EmailOutbox_EnquiryId",
                table: "EmailAlerts",
                newName: "IX_EmailAlerts_EnquiryId");

            migrationBuilder.AddForeignKey(
                name: "FK_EmailAlerts_Enquiries_EnquiryId",
                table: "EmailAlerts",
                column: "EnquiryId",
                principalTable: "Enquiries",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_StatusChanges_Admins_ChangedById",
                table: "StatusChanges",
                column: "ChangedById",
                principalTable: "Admins",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_StatusChanges_Enquiries_EnquiryId",
                table: "StatusChanges",
                column: "EnquiryId",
                principalTable: "Enquiries",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }
    }
}
