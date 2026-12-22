using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Stenory.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class ProfileAndCredits : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<decimal>(
                name: "Credits",
                table: "Attempt",
                type: "numeric(4,1)",
                precision: 4,
                scale: 1,
                nullable: false,
                defaultValue: 1m);

            migrationBuilder.AddColumn<string>(
                name: "DisplayName",
                table: "Account",
                type: "text",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Credits",
                table: "Attempt");

            migrationBuilder.DropColumn(
                name: "DisplayName",
                table: "Account");
        }
    }
}
