using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Stenory.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class GuestModes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropPrimaryKey(
                name: "PK_GuestAnalysis",
                table: "GuestAnalysis");

            migrationBuilder.AddColumn<string>(
                name: "Mode",
                table: "GuestAnalysis",
                type: "text",
                nullable: false,
                defaultValue: "Max");

            migrationBuilder.AddPrimaryKey(
                name: "PK_GuestAnalysis",
                table: "GuestAnalysis",
                columns: new[] { "Id", "MeetingId" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropPrimaryKey(
                name: "PK_GuestAnalysis",
                table: "GuestAnalysis");

            migrationBuilder.DropColumn(
                name: "Mode",
                table: "GuestAnalysis");

            migrationBuilder.AddPrimaryKey(
                name: "PK_GuestAnalysis",
                table: "GuestAnalysis",
                column: "Id");
        }
    }
}
